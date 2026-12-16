import {
  FAVORITES_LIMIT,
  getFavoriteIds,
  isFavoriteSelector,
  updateFavoritesThunk,
} from './favorites.duck';

const userWith = favorites => ({
  id: { uuid: 'user-1' },
  type: 'currentUser',
  attributes: { profile: { privateData: { favorites } } },
});

const sdkWith = latestFavorites => ({
  currentUser: {
    show: jest.fn(() => Promise.resolve({ data: { data: userWith(latestFavorites) } })),
    updateProfile: jest.fn(params =>
      Promise.resolve({ data: { data: userWith(params.privateData.favorites), included: [] } })
    ),
  },
});

const run = (args, sdk) => updateFavoritesThunk(args)(jest.fn(), () => ({}), sdk);

describe('favorites.duck', () => {
  it('adds to the latest saved list, not the possibly stale one in the store', async () => {
    const sdk = sdkWith(['saved-in-another-tab']);
    const action = await run({ listingId: 'listing-1', isFavorite: true }, sdk);

    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: { favorites: ['saved-in-another-tab', 'listing-1'] },
    });
    expect(action.payload).toEqual(['saved-in-another-tab', 'listing-1']);
  });

  it('removes a listing and never saves duplicates', async () => {
    const remove = sdkWith(['a', 'listing-1', 'b']);
    await run({ listingId: 'listing-1', isFavorite: false }, remove);
    expect(remove.currentUser.updateProfile.mock.calls[0][0].privateData.favorites).toEqual([
      'a',
      'b',
    ]);

    const again = sdkWith(['listing-1']);
    await run({ listingId: 'listing-1', isFavorite: true }, again);
    expect(again.currentUser.updateProfile.mock.calls[0][0].privateData.favorites).toEqual([
      'listing-1',
    ]);
  });

  it('refuses to go over the limit', async () => {
    const full = Array.from({ length: FAVORITES_LIMIT }, (_, i) => `listing-${i}`);
    const sdk = sdkWith(full);
    const action = await run({ listingId: 'one-more', isFavorite: true }, sdk);

    expect(sdk.currentUser.updateProfile).not.toHaveBeenCalled();
    expect(action.type).toBe('favorites/update/rejected');
    expect(action.payload.limitReached).toBe(true);
  });

  it('shows the change being saved before the saved list', () => {
    const state = {
      user: { currentUser: userWith(['listing-1']) },
      favorites: { pending: { 'listing-1': false } },
    };
    expect(isFavoriteSelector(state, 'listing-1')).toBe(false);
    expect(isFavoriteSelector({ ...state, favorites: { pending: {} } }, 'listing-1')).toBe(true);
    expect(getFavoriteIds(null)).toEqual([]);
  });
});
