import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { storableError } from '../../util/errors';
import { parse } from '../../util/urlHelpers';
import { listingCardQueryParams } from '../../util/listingCardQuery';
import { addMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { fetchCurrentUser } from '../../ducks/user.duck';
import { getFavoriteIds } from '../../ducks/favorites.duck';

// Same page size as the search results
export const RESULT_PAGE_SIZE = 16;

const resultIds = data => data.data.map(l => l.id);

// ================ Thunks ================ //

/**
 * Loads the current user's favourite listings: one sdk.listings.query with their ids (Sharetribe
 * favourites tutorial). Only published listings come back, so sold, closed and deleted listings
 * drop out of the page by themselves.
 */
const queryFavoritesPayloadCreator = (
  { page, config },
  { dispatch, getState, rejectWithValue, extra: sdk }
) => {
  const ids = getFavoriteIds(getState().user?.currentUser);
  if (ids.length === 0) {
    return {
      ids: [],
      pagination: { page: 1, perPage: RESULT_PAGE_SIZE, totalItems: 0, totalPages: 0 },
    };
  }
  return sdk.listings
    .query({
      ids,
      page,
      perPage: RESULT_PAGE_SIZE,
      ...listingCardQueryParams(config),
    })
    .then(response => {
      dispatch(addMarketplaceEntities(response));
      return { ids: resultIds(response.data), pagination: response.data.meta };
    })
    .catch(e => rejectWithValue(storableError(e)));
};

export const queryFavoritesThunk = createAsyncThunk(
  'FavoritesPage/queryFavorites',
  queryFavoritesPayloadCreator
);

// ================ Slice ================ //

const favoritesPageSlice = createSlice({
  name: 'FavoritesPage',
  initialState: {
    currentPageResultIds: [],
    pagination: null,
    queryInProgress: false,
    queryError: null,
  },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(queryFavoritesThunk.pending, state => {
        state.queryInProgress = true;
        state.queryError = null;
      })
      .addCase(queryFavoritesThunk.fulfilled, (state, action) => {
        state.currentPageResultIds = action.payload.ids;
        state.pagination = action.payload.pagination;
        state.queryInProgress = false;
      })
      .addCase(queryFavoritesThunk.rejected, (state, action) => {
        state.queryInProgress = false;
        state.queryError = action.payload;
      });
  },
});

export default favoritesPageSlice.reducer;

// ================ Load data ================ //

export const loadData = (params, search, config) => dispatch => {
  const { page = 1 } = parse(search);
  // The latest favourites live on the current user (private data)
  return dispatch(fetchCurrentUser()).then(() => dispatch(queryFavoritesThunk({ page, config })));
};
