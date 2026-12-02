import { types as sdkTypes } from '../util/sdkLoader';
import {
  ADS_AWAITING_VERIFICATION_KEY,
  adsAwaitingVerification,
  holdAdUntilEmailVerified,
  MESSAGES_AWAITING_VERIFICATION_KEY,
  holdMessageUntilEmailVerified,
  sendAwaitingVerification,
} from './awaitingVerification';

const { UUID } = sdkTypes;

const userWith = (ids, emailVerified = false) => ({
  id: new UUID('user-1'),
  type: 'currentUser',
  attributes: {
    emailVerified,
    profile: { privateData: { [ADS_AWAITING_VERIFICATION_KEY]: ids } },
  },
});

const userResponse = user => ({ data: { data: user, included: [] } });

const listingResponse = (id, state) => ({
  data: { data: { id: new UUID(id), type: 'ownListing', attributes: { title: 'Ad', state } } },
});

describe('adsAwaitingVerification', () => {
  it('reads the waiting ad ids from the user private data', () => {
    expect(adsAwaitingVerification(userWith(['a', 'b']))).toEqual(['a', 'b']);
    expect(adsAwaitingVerification(userWith(null))).toEqual([]);
    expect(adsAwaitingVerification(null)).toEqual([]);
  });

  it('adds a held ad to the list once', async () => {
    const sdk = {
      currentUser: {
        show: jest.fn(() => Promise.resolve(userResponse(userWith(['a'])))),
        updateProfile: jest.fn(params =>
          Promise.resolve(userResponse(userWith(params.privateData[ADS_AWAITING_VERIFICATION_KEY])))
        ),
      },
    };
    const dispatch = jest.fn();
    const result = await holdAdUntilEmailVerified(new UUID('b'))(dispatch, () => ({}), sdk);
    expect(result).toEqual({ held: true });
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: { [ADS_AWAITING_VERIFICATION_KEY]: ['a', 'b'] },
    });

    sdk.currentUser.show = jest.fn(() => Promise.resolve(userResponse(userWith(['a', 'b']))));
    sdk.currentUser.updateProfile.mockClear();
    await holdAdUntilEmailVerified(new UUID('b'))(dispatch, () => ({}), sdk);
    expect(sdk.currentUser.updateProfile).not.toHaveBeenCalled();
  });

  it('does not hold the ad when the email was verified meanwhile (e.g. in another tab)', async () => {
    const sdk = {
      currentUser: {
        show: jest.fn(() => Promise.resolve(userResponse(userWith(null, true)))),
        updateProfile: jest.fn(),
      },
    };
    const result = await holdAdUntilEmailVerified(new UUID('b'))(jest.fn(), () => ({}), sdk);
    expect(result).toEqual({ held: false });
    expect(sdk.currentUser.updateProfile).not.toHaveBeenCalled();
  });

  it('keeps an ad on the list when sending it failed for a passing reason', async () => {
    const sdk = {
      ownListings: {
        show: jest.fn(({ id }) =>
          id.uuid === 'offline'
            ? Promise.reject({ status: 503 })
            : id.uuid === 'deleted'
            ? Promise.reject({ status: 404 })
            : Promise.resolve(listingResponse(id.uuid, 'draft'))
        ),
        publishDraft: jest.fn(({ id }) =>
          Promise.resolve(listingResponse(id.uuid, 'pendingApproval'))
        ),
      },
      currentUser: {
        updateProfile: jest.fn(() => Promise.resolve(userResponse(userWith(['offline'], true)))),
      },
    };
    const getState = () => ({
      user: { currentUser: userWith(['offline', 'deleted', 'draft-1'], true) },
    });
    const { ads: sent } = await sendAwaitingVerification()(jest.fn(), getState, sdk);
    expect(sent.map(l => l.id.uuid)).toEqual(['draft-1']);
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: {
        [ADS_AWAITING_VERIFICATION_KEY]: ['offline'],
        [MESSAGES_AWAITING_VERIFICATION_KEY]: null,
      },
    });
  });

  it('sends waiting drafts once the email is verified, skips the rest, and clears the list', async () => {
    const sdk = {
      ownListings: {
        show: jest.fn(({ id }) =>
          Promise.resolve(listingResponse(id.uuid, id.uuid === 'gone' ? 'published' : 'draft'))
        ),
        publishDraft: jest.fn(({ id }) =>
          Promise.resolve(listingResponse(id.uuid, 'pendingApproval'))
        ),
      },
      currentUser: {
        updateProfile: jest.fn(() => Promise.resolve(userResponse(userWith(null, true)))),
      },
    };
    const getState = () => ({ user: { currentUser: userWith(['draft-1', 'gone'], true) } });

    const { ads: sent } = await sendAwaitingVerification()(jest.fn(), getState, sdk);

    expect(sdk.ownListings.publishDraft).toHaveBeenCalledTimes(1);
    expect(sent.map(l => l.id.uuid)).toEqual(['draft-1']);
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: {
        [ADS_AWAITING_VERIFICATION_KEY]: null,
        [MESSAGES_AWAITING_VERIFICATION_KEY]: null,
      },
    });
  });

  it('sends nothing while the email is still unverified', async () => {
    const sdk = { ownListings: { show: jest.fn() } };
    const getState = () => ({ user: { currentUser: userWith(['draft-1'], false) } });
    await expect(sendAwaitingVerification()(jest.fn(), getState, sdk)).resolves.toEqual({
      ads: [],
      messages: [],
    });
    expect(sdk.ownListings.show).not.toHaveBeenCalled();
  });

  // ================ Messages (client feedback V1 #10) ================ //

  const buyerWith = (messages, emailVerified = false) => ({
    id: new UUID('buyer-1'),
    type: 'currentUser',
    attributes: {
      emailVerified,
      profile: { privateData: { [MESSAGES_AWAITING_VERIFICATION_KEY]: messages } },
    },
  });

  const publicListing = (id, state, authorId = 'seller-1') => ({
    data: {
      data: {
        id: new UUID(id),
        type: 'listing',
        attributes: {
          state,
          publicData: { transactionProcessAlias: 'default-inquiry/release-1' },
        },
        relationships: { author: { data: { id: new UUID(authorId), type: 'user' } } },
      },
    },
  });

  it('keeps an unverified buyer message on the account', async () => {
    const sdk = {
      currentUser: {
        show: jest.fn(() => Promise.resolve(userResponse(buyerWith([])))),
        updateProfile: jest.fn(params =>
          Promise.resolve(
            userResponse(buyerWith(params.privateData[MESSAGES_AWAITING_VERIFICATION_KEY]))
          )
        ),
      },
    };
    const result = await holdMessageUntilEmailVerified({
      listingId: new UUID('ad-1'),
      message: 'Is it still available?',
      protectedData: { unitType: 'inquiry' },
    })(jest.fn(), () => ({}), sdk);

    expect(result).toEqual({ held: true });
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: {
        [MESSAGES_AWAITING_VERIFICATION_KEY]: [
          {
            listingId: 'ad-1',
            message: 'Is it still available?',
            protectedData: { unitType: 'inquiry' },
          },
        ],
      },
    });
  });

  it('does not hold a message when the email is already verified', async () => {
    const sdk = {
      currentUser: {
        show: jest.fn(() => Promise.resolve(userResponse(buyerWith([], true)))),
        updateProfile: jest.fn(),
      },
    };
    const result = await holdMessageUntilEmailVerified({
      listingId: new UUID('ad-1'),
      message: 'Hi',
    })(jest.fn(), () => ({}), sdk);
    expect(result).toEqual({ held: false });
    expect(sdk.currentUser.updateProfile).not.toHaveBeenCalled();
  });

  it('sends waiting messages after verification, skipping sold ads and own ads', async () => {
    const waiting = [
      { listingId: 'live', message: 'Still for sale?', protectedData: { unitType: 'inquiry' } },
      { listingId: 'sold', message: 'Hi', protectedData: {} },
      { listingId: 'mine', message: 'Hi', protectedData: {} },
    ];
    const sdk = {
      listings: {
        show: jest.fn(({ id }) =>
          Promise.resolve(
            id.uuid === 'sold'
              ? publicListing('sold', 'closed')
              : id.uuid === 'mine'
              ? publicListing('mine', 'published', 'buyer-1')
              : publicListing('live', 'published')
          )
        ),
      },
      transactions: {
        query: jest.fn(() => Promise.resolve({ data: { data: [] } })),
        initiate: jest.fn(() => Promise.resolve({ data: { data: { id: new UUID('tx-1') } } })),
      },
      messages: { send: jest.fn() },
      currentUser: {
        updateProfile: jest.fn(() => Promise.resolve(userResponse(buyerWith(null, true)))),
      },
    };
    const getState = () => ({ user: { currentUser: buyerWith(waiting, true) } });

    const { messages } = await sendAwaitingVerification()(jest.fn(), getState, sdk);

    expect(sdk.transactions.initiate).toHaveBeenCalledTimes(1);
    expect(sdk.transactions.initiate.mock.calls[0][0].params.protectedData).toEqual({
      unitType: 'inquiry',
      inquiryMessage: 'Still for sale?',
    });
    expect(messages.map(m => m.transactionId.uuid)).toEqual(['tx-1']);
    expect(sdk.currentUser.updateProfile.mock.calls[0][0].privateData).toEqual({
      [ADS_AWAITING_VERIFICATION_KEY]: null,
      [MESSAGES_AWAITING_VERIFICATION_KEY]: null,
    });
  });
});
