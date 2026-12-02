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
 * Keeps a draft ad until the seller has verified their email.
 *
 * @param {Object} listingId listing UUID
 * @returns {Function} thunk resolving to the listing id
 */
export const holdAdUntilEmailVerified = listingId => (dispatch, getState, sdk) => {
  const id = listingId?.uuid || `${listingId}`;
  return sdk.currentUser
    .show()
    .then(response => {
      const latest = adsAwaitingVerification(response.data.data);
      return latest.includes(id) ? null : saveAwaitingIds(sdk, dispatch, [...latest, id]);
    })
    .then(() => listingId)
    .catch(e => {
      throw storableError(e);
    });
};

/**
 * Sends the seller's waiting draft ads for approval and clears the list. Only runs for a
 * verified email. An ad that was deleted or already sent in the meantime is skipped.
 *
 * @returns {Function} thunk resolving to the ads that were sent (listing entities)
 */
export const sendAdsAwaitingVerification = () => (dispatch, getState, sdk) => {
  const currentUser = getState().user?.currentUser;
  const ids = adsAwaitingVerification(currentUser);
  if (!currentUser?.attributes?.emailVerified || ids.length === 0) {
    return Promise.resolve([]);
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
          return null;
        }
        dispatch(addMarketplaceEntities(response));
        return response.data.data;
      })
      .catch(() => null);
  };

  // One at a time keeps this gentle on the API's rate limits
  return ids
    .reduce(
      (chain, id) => chain.then(sent => publishOne(id).then(listing => [...sent, listing])),
      Promise.resolve([])
    )
    .then(sent => saveAwaitingIds(sdk, dispatch, []).then(() => sent.filter(Boolean)));
};
