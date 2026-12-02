/**
 * Ads and messages that wait for their user's email verification.
 *
 * Users verify their email before an ad is sent for approval or a message goes to a seller;
 * otherwise they would miss the approval email and replies. Until then:
 * - an unverified seller's ad is saved as a draft and its id kept in their private data
 *   (client feedback V1 #11)
 * - an unverified buyer's message is kept in their private data (client feedback V1 #10)
 *
 * The email verification page then sends them. Keeping them on the account (not in the browser)
 * means it also works when the email is opened on another device. The top bar tries again on a
 * later page load if something failed for a passing reason.
 */
import { denormalisedResponseEntities } from '../util/data';
import { types as sdkTypes } from '../util/sdkLoader';
import { storableError } from '../util/errors';
import { LISTING_STATE_DRAFT, LISTING_STATE_PUBLISHED } from '../util/types';
import { sendInquiryMessage } from '../util/inquiryConversation';
import { addMarketplaceEntities } from './marketplaceData.duck';
import { setCurrentUser, setCurrentUserHasOrders } from './user.duck';

const { UUID } = sdkTypes;

export const ADS_AWAITING_VERIFICATION_KEY = 'adsAwaitingVerification';
export const MESSAGES_AWAITING_VERIFICATION_KEY = 'messagesAwaitingVerification';
// Private data is small: a buyer can't queue more than this many messages
const MAX_MESSAGES_AWAITING = 10;

const CURRENT_USER_QUERY = {
  expand: true,
  include: ['profileImage'],
  'fields.image': ['variants.square-small', 'variants.square-small2x'],
};

const privateData = user => user?.attributes?.profile?.privateData || {};

/**
 * Listing ids (uuid strings) of ads waiting for the user's email verification.
 *
 * @param {Object} currentUser
 * @returns {Array<string>}
 */
export const adsAwaitingVerification = currentUser => {
  const ids = privateData(currentUser)[ADS_AWAITING_VERIFICATION_KEY];
  return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
};

/**
 * Messages waiting for the user's email verification.
 *
 * @param {Object} currentUser
 * @returns {Array<{ listingId: string, message: string, protectedData: Object }>}
 */
export const messagesAwaitingVerification = currentUser => {
  const messages = privateData(currentUser)[MESSAGES_AWAITING_VERIFICATION_KEY];
  return Array.isArray(messages)
    ? messages.filter(m => typeof m?.listingId === 'string' && typeof m?.message === 'string')
    : [];
};

/**
 * Whether anything waits for the user's email verification.
 *
 * @param {Object} currentUser
 * @returns {boolean}
 */
export const hasAnythingAwaitingVerification = currentUser =>
  adsAwaitingVerification(currentUser).length > 0 ||
  messagesAwaitingVerification(currentUser).length > 0;

const savePrivateData = (sdk, dispatch, data) =>
  sdk.currentUser.updateProfile({ privateData: data }, CURRENT_USER_QUERY).then(response => {
    const [currentUser] = denormalisedResponseEntities(response);
    dispatch(setCurrentUser(currentUser));
    return currentUser;
  });

const orNull = list => (list.length > 0 ? list : null);

// Reads the user as the API has it now. A verified email means nothing needs to wait.
const withFreshUser = (sdk, work) =>
  sdk.currentUser
    .show()
    .then(response => work(response.data.data))
    .catch(e => {
      throw storableError(e);
    });

/**
 * Keeps a draft ad until the seller has verified their email. If the email was verified
 * meanwhile (e.g. in another tab), the ad isn't held and the caller sends it as usual.
 *
 * @param {Object} listingId listing UUID
 * @returns {Function} thunk resolving to { held: boolean }
 */
export const holdAdUntilEmailVerified = listingId => (dispatch, getState, sdk) => {
  const id = listingId?.uuid || `${listingId}`;
  return withFreshUser(sdk, user => {
    if (user.attributes.emailVerified) {
      return { held: false };
    }
    const latest = adsAwaitingVerification(user);
    const saved = latest.includes(id)
      ? null
      : savePrivateData(sdk, dispatch, { [ADS_AWAITING_VERIFICATION_KEY]: [...latest, id] });
    return Promise.resolve(saved).then(() => ({ held: true }));
  });
};

/**
 * Keeps a buyer's message until they have verified their email. If the email was verified
 * meanwhile, the message isn't held and the caller sends it as usual.
 *
 * @param {Object} params
 * @param {Object} params.listingId listing UUID
 * @param {string} params.message
 * @param {Object} [params.protectedData] transaction data for a new inquiry
 * @returns {Function} thunk resolving to { held: boolean }
 */
export const holdMessageUntilEmailVerified = ({ listingId, message, protectedData = {} }) => (
  dispatch,
  getState,
  sdk
) => {
  const id = listingId?.uuid || `${listingId}`;
  return withFreshUser(sdk, user => {
    if (user.attributes.emailVerified) {
      return { held: false };
    }
    const waiting = [
      ...messagesAwaitingVerification(user),
      { listingId: id, message, protectedData },
    ].slice(-MAX_MESSAGES_AWAITING);
    return savePrivateData(sdk, dispatch, {
      [MESSAGES_AWAITING_VERIFICATION_KEY]: waiting,
    }).then(() => ({ held: true }));
  });
};

// A failure worth another try later (no connection, rate limit, server error). Anything else
// (the ad is gone, no right to post) is dropped: an ad then stays a draft in "Your listings".
const isTransientError = e => !e?.status || e.status === 429 || e.status >= 500;

// One at a time keeps this gentle on the API's rate limits
const oneByOne = (items, send) =>
  items.reduce(
    (chain, item) => chain.then(results => send(item).then(result => [...results, result])),
    Promise.resolve([])
  );

const publishAd = (sdk, dispatch) => uuid => {
  const id = new UUID(uuid);
  return sdk.ownListings
    .show({ id })
    .then(response => {
      const state = response.data.data.attributes.state;
      return state === LISTING_STATE_DRAFT
        ? sdk.ownListings.publishDraft({ id }, { expand: true })
        : null;
    })
    .then(response => {
      if (!response) {
        return { item: uuid };
      }
      dispatch(addMarketplaceEntities(response));
      return { item: uuid, sent: response.data.data };
    })
    .catch(e => ({ item: uuid, retry: isTransientError(e) }));
};

// A message is only sent while the ad is live and isn't the buyer's own
const sendMessage = (sdk, currentUserId) => waiting =>
  sdk.listings
    .show({ id: new UUID(waiting.listingId), include: ['author'] })
    .then(response => {
      const listing = response.data.data;
      const authorId = listing.relationships?.author?.data?.id?.uuid;
      if (listing.attributes.state !== LISTING_STATE_PUBLISHED || authorId === currentUserId) {
        return { item: waiting };
      }
      return sendInquiryMessage(sdk, listing, waiting.message, waiting.protectedData).then(
        transactionId => ({
          item: waiting,
          sent: { transactionId, listingId: waiting.listingId },
        })
      );
    })
    .catch(e => ({ item: waiting, retry: isTransientError(e) }));

let sendInFlight = null;

/**
 * Sends everything that waited for the user's email verification: draft ads go for approval,
 * messages go to the sellers. Only runs for a verified email. What failed for a passing reason
 * stays waiting for a later try; the rest (deleted or sold ads, own ads) is dropped.
 *
 * @returns {Function} thunk resolving to { ads: Array<listing>, messages: Array<{ transactionId, listingId }> }
 */
export const sendAwaitingVerification = () => (dispatch, getState, sdk) => {
  const currentUser = getState().user?.currentUser;
  const ads = adsAwaitingVerification(currentUser);
  const messages = messagesAwaitingVerification(currentUser);
  if (!currentUser?.attributes?.emailVerified || ads.length + messages.length === 0) {
    return Promise.resolve({ ads: [], messages: [] });
  }
  // The verification page and the top bar may both ask: one run, same answer
  if (sendInFlight) {
    return sendInFlight;
  }

  const results = { ads: [], messages: [] };
  sendInFlight = oneByOne(ads, publishAd(sdk, dispatch))
    .then(adResults => {
      results.ads = adResults;
      return oneByOne(messages, sendMessage(sdk, currentUser.id?.uuid));
    })
    .then(messageResults => {
      results.messages = messageResults;
      if (messageResults.some(r => r.sent)) {
        dispatch(setCurrentUserHasOrders());
      }
      const stillWaiting = list => orNull(list.filter(r => r.retry).map(r => r.item));
      return savePrivateData(sdk, dispatch, {
        [ADS_AWAITING_VERIFICATION_KEY]: stillWaiting(results.ads),
        [MESSAGES_AWAITING_VERIFICATION_KEY]: stillWaiting(results.messages),
      }).catch(() => {});
    })
    .then(() => ({
      ads: results.ads.map(r => r.sent).filter(Boolean),
      messages: results.messages.map(r => r.sent).filter(Boolean),
    }))
    .finally(() => {
      sendInFlight = null;
    });
  return sendInFlight;
};
