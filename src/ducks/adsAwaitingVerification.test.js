import { types as sdkTypes } from '../util/sdkLoader';
import {
  ADS_AWAITING_VERIFICATION_KEY,
  adsAwaitingVerification,
  holdAdUntilEmailVerified,
  sendAdsAwaitingVerification,
} from './adsAwaitingVerification';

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
    await holdAdUntilEmailVerified(new UUID('b'))(dispatch, () => ({}), sdk);
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: { [ADS_AWAITING_VERIFICATION_KEY]: ['a', 'b'] },
    });

    sdk.currentUser.show = jest.fn(() => Promise.resolve(userResponse(userWith(['a', 'b']))));
    sdk.currentUser.updateProfile.mockClear();
    await holdAdUntilEmailVerified(new UUID('b'))(dispatch, () => ({}), sdk);
    expect(sdk.currentUser.updateProfile).not.toHaveBeenCalled();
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

    const sent = await sendAdsAwaitingVerification()(jest.fn(), getState, sdk);

    expect(sdk.ownListings.publishDraft).toHaveBeenCalledTimes(1);
    expect(sent.map(l => l.id.uuid)).toEqual(['draft-1']);
    expect(sdk.currentUser.updateProfile.mock.calls[0][0]).toEqual({
      privateData: { [ADS_AWAITING_VERIFICATION_KEY]: null },
    });
  });

  it('sends nothing while the email is still unverified', async () => {
    const sdk = { ownListings: { show: jest.fn() } };
    const getState = () => ({ user: { currentUser: userWith(['draft-1'], false) } });
    await expect(sendAdsAwaitingVerification()(jest.fn(), getState, sdk)).resolves.toEqual([]);
    expect(sdk.ownListings.show).not.toHaveBeenCalled();
  });
});
