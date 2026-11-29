import { sendInquiryThunk } from './ListingPage.duck';

const listing = publicData => ({
  id: { uuid: 'listing-1' },
  type: 'listing',
  attributes: { publicData },
});

const run = (args, sdk) => sendInquiryThunk(args)(jest.fn(), () => ({}), sdk);

describe('sendInquiry', () => {
  it('starts an inquiry-process conversation with the message in protectedData', async () => {
    const sdk = {
      transactions: {
        // No earlier conversation about this listing
        query: jest.fn(() => Promise.resolve({ data: { data: [] } })),
        initiate: jest.fn(() => Promise.resolve({ data: { data: { id: { uuid: 'tx-1' } } } })),
      },
      messages: { send: jest.fn() },
    };

    const action = await run(
      {
        listing: listing({ transactionProcessAlias: 'default-inquiry/release-1' }),
        message: 'Is it still available?',
        protectedData: { unitType: 'inquiry' },
      },
      sdk
    );

    expect(sdk.transactions.initiate).toHaveBeenCalledWith({
      transition: 'transition/inquire-without-payment',
      processAlias: 'default-inquiry/release-1',
      params: {
        listingId: { uuid: 'listing-1' },
        protectedData: { unitType: 'inquiry', inquiryMessage: 'Is it still available?' },
      },
    });
    // The message is the inquiry itself, not a separate chat message
    expect(sdk.messages.send).not.toHaveBeenCalled();
    expect(action.payload).toEqual({ uuid: 'tx-1' });
  });
});
