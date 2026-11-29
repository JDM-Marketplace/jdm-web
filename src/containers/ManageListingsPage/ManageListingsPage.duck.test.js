import { markListingSoldThunk, openListingThunk } from './ManageListingsPage.duck';

const listingId = { uuid: 'listing-1' };

const listingResponse = publicData => ({
  data: {
    data: { id: listingId, type: 'ownListing', attributes: { state: 'closed', publicData } },
  },
});

const run = (thunk, sdk) => thunk(listingId)(jest.fn(), () => ({}), sdk);

describe('ManageListingsPage.duck sold listings', () => {
  it('marks a listing sold, then closes it', async () => {
    const calls = [];
    const sdk = {
      ownListings: {
        update: jest.fn(params => {
          calls.push('update');
          return Promise.resolve(listingResponse(params.publicData));
        }),
        close: jest.fn(() => {
          calls.push('close');
          return Promise.resolve(listingResponse({ sold: true }));
        }),
      },
    };

    const action = await run(markListingSoldThunk, sdk);

    expect(calls).toEqual(['update', 'close']);
    const { publicData } = sdk.ownListings.update.mock.calls[0][0];
    expect(publicData.sold).toBe(true);
    expect(typeof publicData.soldAt).toBe('string');
    expect(sdk.ownListings.close).toHaveBeenCalledWith({ id: listingId }, { expand: true });
    expect(action.type).toBe('app/ManageListingsPage/markListingSold/fulfilled');
  });

  it('does not close the listing when saving the sold flag fails', async () => {
    const sdk = {
      ownListings: {
        update: jest.fn(() => Promise.reject(new Error('fail'))),
        close: jest.fn(),
      },
    };

    const action = await run(markListingSoldThunk, sdk);

    expect(sdk.ownListings.close).not.toHaveBeenCalled();
    expect(action.type).toBe('app/ManageListingsPage/markListingSold/rejected');
  });

  it('clears the sold flag when a sold listing is opened again', async () => {
    const sdk = {
      ownListings: {
        open: jest.fn(() => Promise.resolve(listingResponse({ sold: true }))),
        update: jest.fn(() => Promise.resolve(listingResponse({}))),
      },
    };

    await run(openListingThunk, sdk);

    expect(sdk.ownListings.update).toHaveBeenCalledWith(
      { id: listingId, publicData: { sold: null, soldAt: null } },
      { expand: true }
    );
  });

  it('opens a closed, unsold listing without updating it', async () => {
    const sdk = {
      ownListings: {
        open: jest.fn(() => Promise.resolve(listingResponse({}))),
        update: jest.fn(),
      },
    };

    await run(openListingThunk, sdk);

    expect(sdk.ownListings.update).not.toHaveBeenCalled();
  });
});
