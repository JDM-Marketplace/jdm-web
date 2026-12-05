import { testingLibrary, TestProvider } from '../../../util/testHelpers';
import { createCurrentUser, createListing } from '../../../util/testData';
import { getKeptMessage, keepMessage } from '../../../util/keptMessages';
import { holdMessageUntilEmailVerified } from '../../../ducks/awaitingVerification';

import useJdmMessageSeller, {
  MESSAGE_NOTICE_HELD,
  MESSAGE_NOTICE_OWN_AD,
  MESSAGE_NOTICE_UNAVAILABLE,
} from './useJdmMessageSeller';

const { renderHook, act, waitFor } = testingLibrary;

jest.mock('../../../ducks/awaitingVerification', () => ({
  holdMessageUntilEmailVerified: jest.fn(),
}));

const routes = [
  { path: '/login', name: 'LoginPage' },
  { path: '/order/:id', name: 'OrderDetailsPage' },
  { path: '/no-access/:missingAccessRight', name: 'NoAccessPage' },
];

const verifiedUser = (emailVerified = true) => {
  const user = createCurrentUser('buyer');
  user.attributes.emailVerified = emailVerified;
  user.attributes.state = 'active';
  user.effectivePermissionSet = {
    id: 'perm',
    type: 'permissionSet',
    attributes: { initiateTransactions: 'permission/allow' },
  };
  return user;
};

const setup = (overrides = {}) => {
  const history = { push: jest.fn() };
  const onSendInquiry = jest.fn(() => Promise.resolve({ uuid: 'tx-1' }));
  let modalOpen = false;
  const setModalOpen = jest.fn(open => {
    modalOpen = open;
  });
  const listing = createListing('ad-1', { state: overrides.state || 'published' });
  const params = {
    listing,
    listingReady: true,
    listingId: 'ad-1',
    isAuthenticated: false,
    currentUser: null,
    isOwnListing: false,
    location: { pathname: '/l/silvia/ad-1', search: '', hash: '' },
    history,
    routes,
    protectedData: { unitType: 'inquiry' },
    onSendInquiry,
    modalOpen,
    setModalOpen,
    ...overrides,
  };
  const hook = renderHook(() => useJdmMessageSeller(params), {
    wrapper: ({ children }) => <TestProvider>{children}</TestProvider>,
  });
  return { hook, history, onSendInquiry, setModalOpen };
};

describe('useJdmMessageSeller (client feedback V1 #10)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    holdMessageUntilEmailVerified.mockImplementation(() => () => Promise.resolve({ held: true }));
  });

  it('lets a signed-out buyer type, keeps the message and opens Log in on Send', async () => {
    const { hook, history, setModalOpen, onSendInquiry } = setup();

    act(() => hook.result.current.openMessageBox());
    expect(setModalOpen).toHaveBeenCalledWith(true);

    await act(() => hook.result.current.submitMessage({ message: '  Still for sale?  ' }));

    expect(onSendInquiry).not.toHaveBeenCalled();
    expect(getKeptMessage('ad-1')).toEqual({ message: 'Still for sale?', sendPending: true });
    expect(history.push).toHaveBeenCalledWith('/login/', {
      from: '/l/silvia/ad-1',
      savedEntry: true,
    });
  });

  it('sends the kept message once the buyer is back signed in with a verified email', async () => {
    keepMessage('ad-1', 'Still for sale?', { sendRequested: true });
    const { history, onSendInquiry } = setup({
      isAuthenticated: true,
      currentUser: verifiedUser(true),
    });

    await waitFor(() => expect(onSendInquiry).toHaveBeenCalledTimes(1));
    expect(onSendInquiry.mock.calls[0][1]).toBe('Still for sale?');
    await waitFor(() => expect(history.push).toHaveBeenCalledWith('/order/tx-1/'));
    expect(getKeptMessage('ad-1')).toBeNull();
  });

  it('keeps the message on the account and asks to verify when the email is not verified', async () => {
    keepMessage('ad-1', 'Still for sale?', { sendRequested: true });
    const { hook, onSendInquiry } = setup({
      isAuthenticated: true,
      currentUser: verifiedUser(false),
    });

    await waitFor(() => expect(hook.result.current.notice).toBe(MESSAGE_NOTICE_HELD));
    expect(onSendInquiry).not.toHaveBeenCalled();
    expect(holdMessageUntilEmailVerified).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Still for sale?',
        protectedData: { unitType: 'inquiry' },
      })
    );
    expect(getKeptMessage('ad-1')).toBeNull();
  });

  it('does not message the seller about their own ad', async () => {
    keepMessage('ad-1', 'Hi', { sendRequested: true });
    const { hook, onSendInquiry } = setup({
      isAuthenticated: true,
      currentUser: verifiedUser(true),
      isOwnListing: true,
    });

    await waitFor(() => expect(hook.result.current.notice).toBe(MESSAGE_NOTICE_OWN_AD));
    expect(onSendInquiry).not.toHaveBeenCalled();
  });

  it('does not send to an ad that is no longer available, and keeps the text', async () => {
    keepMessage('ad-1', 'Hi', { sendRequested: true });
    const { hook, onSendInquiry } = setup({
      isAuthenticated: true,
      currentUser: verifiedUser(true),
      state: 'closed',
    });

    await waitFor(() => expect(hook.result.current.notice).toBe(MESSAGE_NOTICE_UNAVAILABLE));
    expect(onSendInquiry).not.toHaveBeenCalled();
    expect(hook.result.current.initialValues).toEqual({ message: 'Hi' });
  });

  it('does not send a message pressed more than an hour ago', () => {
    keepMessage('ad-1', 'Hi', { sendRequested: true }, Date.now() - 2 * 60 * 60 * 1000);
    const { onSendInquiry } = setup({
      isAuthenticated: true,
      currentUser: verifiedUser(true),
    });
    expect(onSendInquiry).not.toHaveBeenCalled();
  });
});
