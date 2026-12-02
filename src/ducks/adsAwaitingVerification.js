/**
 * Ads that wait for their seller's email verification.
 *
 * Sellers must verify their email before an ad is sent for approval; otherwise they would miss
 * the approval email and buyers' messages. When an unverified seller submits an ad, it's saved
 * as a draft and its id is kept in the seller's private data. The email verification page then
 * sends those drafts for approval. Keeping the list on the account (not in the browser) means it
 * also works when the seller opens the verification email on another device.
 */
import { denormalisedResponseEntities } from '../util/data';
import { types as sdkTypes } from '../util/sdkLoader';
import { storableError } from '../util/errors';
import { LISTING_STATE_DRAFT } from '../util/types';
import { addMarketplaceEntities } from './marketplaceData.duck';
import { setCurrentUser } from './user.duck';

const { UUID } = sdkTypes;

export const ADS_AWAITING_VERIFICATION_KEY = 'adsAwaitingVerification';

const CURRENT_USER_QUERY = {
  expand: true,
  include: ['profileImage'],
  'fields.image': ['variants.square-small', 'variants.square-small2x'],
};

/**
 * Listing ids (uuid strings) waiting for the user's email verification.
 *
 * @param {Object} currentUser
 * @returns {Array<string>}
 */
export const adsAwaitingVerification = currentUser => {
  const ids = currentUser?.attributes?.profile?.privateData?.[ADS_AWAITING_VERIFICATION_KEY];
  return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
};

const saveAwaitingIds = (sdk, dispatch, ids) =>
  sdk.currentUser
    .updateProfile(
      { privateData: { [ADS_AWAITING_VERIFICATION_KEY]: ids.length > 0 ? ids : null } },
      CURRENT_USER_QUERY
    )
    .then(response => {
      const [currentUser] = denormalisedResponseEntities(response);
      dispatch(setCurrentUser(currentUser));
      return currentUser;
    });

/**
 * Keeps a draft ad until the seller has verified their email. The decision is made on the
 * user as the API has it now: if the email was verified meanwhile (e.g. in another tab), the ad
 * isn't held and the caller sends it as usual.
 *
 * @param {Object} listingId listing UUID
 * @returns {Function} thunk resolving to { held: boolean }
 */
export const holdAdUntilEmailVerified = listingId => (dispatch, getState, sdk) => {
  const id = listingId?.uuid || `${listingId}`;
  return sdk.currentUser
    .show()
    .then(response => {
      const user = response.data.data;
      if (user.attributes.emailVerified) {
        return { held: false };
      }
      const latest = adsAwaitingVerification(user);
      const saved = latest.includes(id) ? null : saveAwaitingIds(sdk, dispatch, [...latest, id]);
      return Promise.resolve(saved).then(() => ({ held: true }));
    })
    .catch(e => {
      throw storableError(e);
    });
};

// A failure worth another try later (no connection, rate limit, server error). Anything else
// (the ad is gone, no right to post) is dropped: the ad stays a draft in "Your listings".
const isTransientError = e => !e?.status || e.status === 429 || e.status >= 500;

let sendInFlight = null;

/**
 * Sends the seller's waiting draft ads for approval. Only runs for a verified email. An ad that
 * was deleted or already sent in the meantime is skipped; one that failed for a passing reason
 * stays on the list and is tried again on a later page load (see TopbarContainer).
 *
 * @returns {Function} thunk resolving to the ads that were sent (listing entities)
 */
export const sendAdsAwaitingVerification = () => (dispatch, getState, sdk) => {
  const currentUser = getState().user?.currentUser;
  const ids = adsAwaitingVerification(currentUser);
  if (!currentUser?.attributes?.emailVerified || ids.length === 0) {
    return Promise.resolve([]);
  }
  // The verification page and the top bar may both ask: one run, same answer
  if (sendInFlight) {
    return sendInFlight;
  }

  const publishOne = uuid => {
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
          return { uuid };
        }
        dispatch(addMarketplaceEntities(response));
        return { uuid, listing: response.data.data };
      })
      .catch(e => ({ uuid, retry: isTransientError(e) }));
  };

  // One at a time keeps this gentle on the API's rate limits
  sendInFlight = ids
    .reduce(
      (chain, id) => chain.then(results => publishOne(id).then(result => [...results, result])),
      Promise.resolve([])
    )
    .then(results => {
      const stillWaiting = results.filter(r => r.retry).map(r => r.uuid);
      const sent = results.map(r => r.listing).filter(Boolean);
      return saveAwaitingIds(sdk, dispatch, stillWaiting)
        .catch(() => {})
        .then(() => sent);
    })
    .finally(() => {
      sendInFlight = null;
    });
  return sendInFlight;
};
