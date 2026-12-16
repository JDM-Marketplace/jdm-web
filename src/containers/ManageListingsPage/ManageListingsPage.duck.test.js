import { openListingThunk } from './ManageListingsPage.duck';

const listingId = { uuid: 'listing-1' };

const listingResponse = publicData => ({
  data: {
    data: { id: listingId, type: 'ownListing', attributes: { state: 'closed', publicData } },
  },
});

const run = (thunk, sdk) => thunk(listingId)(jest.fn(), () => ({}), sdk);

describe('ManageListingsPage.duck sold listings', () => {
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
