import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import { createCurrentUser, createOwnListing } from '../../util/testData';

import { EmailVerificationPageComponent } from './EmailVerificationPage';

const { screen, waitFor } = testingLibrary;

jest.mock('../TopbarContainer/TopbarContainer', () => () => null);
jest.mock('../FooterContainer/FooterContainer', () => () => null);

const verifiedUser = () => {
  const user = createCurrentUser('me');
  user.attributes.emailVerified = true;
  user.attributes.pendingEmail = null;
  return user;
};

const props = overrides => ({
  scrollingDisabled: false,
  submitVerification: jest.fn(() => Promise.resolve()),
  emailVerificationInProgress: false,
  verificationError: null,
  location: { search: '?t=token' },
  ...overrides,
});

describe('EmailVerificationPage', () => {
  it('sends the ads that waited for the email verification, then shows the submitted page', async () => {
    const ad = createOwnListing('ad-1', { title: '1992 Honda Beat', state: 'pendingApproval' });
    const onSendAwaitingVerification = jest.fn(() => Promise.resolve({ ads: [ad], messages: [] }));

    render(
      <EmailVerificationPageComponent
        {...props({
          currentUser: verifiedUser(),
          isVerified: true,
          onSendAwaitingVerification,
        })}
      />
    );

    expect(screen.getByText('EmailVerificationPage.sendingAds')).toBeInTheDocument();
    expect(onSendAwaitingVerification).toHaveBeenCalledTimes(1);
    // Redirected away to the ad's "submitted" page
    await waitFor(() =>
      expect(screen.queryByText('EmailVerificationPage.sendingAds')).not.toBeInTheDocument()
    );
  });

  it('does not send anything before the email is verified', () => {
    const onSendAwaitingVerification = jest.fn(() => Promise.resolve({ ads: [], messages: [] }));
    const user = createCurrentUser('me');
    user.attributes.emailVerified = false;

    render(
      <EmailVerificationPageComponent
        {...props({ currentUser: user, isVerified: false, onSendAwaitingVerification })}
      />
    );

    expect(onSendAwaitingVerification).not.toHaveBeenCalled();
  });
});
