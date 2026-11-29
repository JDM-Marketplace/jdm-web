import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { denormalisedResponseEntities } from '../util/data';
import { storableError } from '../util/errors';
import { setCurrentUser } from './user.duck';

/**
 * Favourite listings (client feedback: heart on listings, "see all favourited listings").
 *
 * Follows Sharetribe's favourites tutorial (docs/tutorial/favorite-bikes): the listing ids are
 * kept in the current user's private data (profile.privateData.favorites), which only the user
 * can see. Extras:
 * - read the latest list before writing, so another tab's change is not overwritten
 * - the heart changes at once (optimistic) and goes back if saving fails
 * - at most FAVORITES_LIMIT listings: the favourites page loads them with one
 *   sdk.listings.query({ ids }), which takes at most 100 ids
 */
export const FAVORITES_LIMIT = 100;

const PENDING_FAVORITE_KEY = 'jdmPendingFavorite';

/**
 * The favourite listing ids of the current user.
 *
 * @param {Object} currentUser current user entity
 * @returns {Array<string>}
 */
export const getFavoriteIds = currentUser => {
  const favorites = currentUser?.attributes?.profile?.privateData?.favorites;
  return Array.isArray(favorites) ? favorites : [];
};

// ================ Pending favourite (logged out visitors) ================ //

/**
 * A logged-out visitor's favourite, saved after they log in (sessionStorage, this tab only).
 *
 * @param {string} listingId
 */
export const setPendingFavorite = listingId => {
  try {
    window.sessionStorage.setItem(PENDING_FAVORITE_KEY, listingId);
  } catch (e) {
    // Storage unavailable (private mode, blocked): the visitor taps the heart again after login
  }
};

/**
 * Returns and forgets the pending favourite, if any.
 *
 * @returns {string|null}
 */
export const takePendingFavorite = () => {
  try {
    const listingId = window.sessionStorage.getItem(PENDING_FAVORITE_KEY);
    window.sessionStorage.removeItem(PENDING_FAVORITE_KEY);
    return listingId;
  } catch (e) {
    return null;
  }
};

// ================ Thunks ================ //

const updateFavoritesPayloadCreator = (
  { listingId, isFavorite },
  { dispatch, rejectWithValue, extra: sdk }
) => {
  return sdk.currentUser
    .show()
    .then(response => {
      const latest = getFavoriteIds(response.data.data);
      const without = latest.filter(id => id !== listingId);
      if (isFavorite && !latest.includes(listingId) && latest.length >= FAVORITES_LIMIT) {
        const error = new Error('Favourites limit reached');
        error.limitReached = true;
        throw error;
      }
      const favorites = isFavorite ? [...without, listingId] : without;
      return sdk.currentUser.updateProfile(
        { privateData: { favorites } },
        {
          expand: true,
          include: ['profileImage'],
          'fields.image': ['variants.square-small', 'variants.square-small2x'],
        }
      );
    })
    .then(response => {
      const [currentUser] = denormalisedResponseEntities(response);
      dispatch(setCurrentUser(currentUser));
      return getFavoriteIds(currentUser);
    })
    .catch(e => {
      return rejectWithValue({ ...storableError(e), limitReached: !!e.limitReached });
    });
};

export const updateFavoritesThunk = createAsyncThunk(
  'favorites/update',
  updateFavoritesPayloadCreator
);

/**
 * Adds or removes a listing from the current user's favourites.
 *
 * @param {string} listingId listing uuid
 * @param {boolean} isFavorite true to add, false to remove
 */
export const updateFavorite = (listingId, isFavorite) => dispatch =>
  dispatch(updateFavoritesThunk({ listingId, isFavorite }));

// ================ Slice ================ //

const favoritesSlice = createSlice({
  name: 'favorites',
  initialState: {
    // listingId => true / false while saving (shown instead of the saved value)
    pending: {},
    // listingId of the last failed change, and whether it failed on the limit
    error: null,
  },
  reducers: {
    clearFavoriteError: state => {
      state.error = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(updateFavoritesThunk.pending, (state, action) => {
        const { listingId, isFavorite } = action.meta.arg;
        state.pending[listingId] = isFavorite;
        state.error = null;
      })
      .addCase(updateFavoritesThunk.fulfilled, (state, action) => {
        delete state.pending[action.meta.arg.listingId];
      })
      .addCase(updateFavoritesThunk.rejected, (state, action) => {
        const { listingId } = action.meta.arg;
        delete state.pending[listingId];
        state.error = { listingId, limitReached: !!action.payload?.limitReached };
      });
  },
});

export const { clearFavoriteError } = favoritesSlice.actions;
export default favoritesSlice.reducer;

/**
 * Whether the listing shows as a favourite: the change being saved, else the saved list.
 *
 * @param {Object} state Redux state
 * @param {string} listingId
 * @returns {boolean}
 */
export const isFavoriteSelector = (state, listingId) => {
  const pending = state.favorites?.pending?.[listingId];
  return typeof pending === 'boolean'
    ? pending
    : getFavoriteIds(state.user?.currentUser).includes(listingId);
};
