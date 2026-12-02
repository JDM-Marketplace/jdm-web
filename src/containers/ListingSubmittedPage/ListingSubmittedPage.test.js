import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import { createCurrentUser } from '../../util/testData';

import ListingSubmittedPage from './ListingSubmittedPage';

const { screen } = testingLibrary;

jest.mock('../TopbarContainer/TopbarContainer', () => () => null);
jest.mock('../FooterContainer/FooterContainer', () => () => null);

const renderPage = currentUser =>
  render(<ListingSubmittedPage />, {
    initialState: {
      user: {
        currentUser,
        sendVerificationEmailInProgress: false,
        sendVerificationEmailError: null,
      },
    },
  });

describe('ListingSubmittedPage', () => {
  it('confirms the ad was sent for review', () => {
    const user = createCurrentUser('me');
    user.attributes.emailVerified = true;
    renderPage(user);
    expect(screen.getByText('ListingSubmittedPage.heading')).toBeInTheDocument();
    expect(screen.queryByText('ListingSubmittedPage.verifyHeading')).not.toBeInTheDocument();
  });

  it('asks a seller who has not verified their email yet to verify, with a resend button', () => {
    const user = createCurrentUser('me');
    user.attributes.emailVerified = false;
    renderPage(user);
    expect(screen.getByText('ListingSubmittedPage.verifyHeading')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'ListingSubmittedPage.verifyResend' })
    ).toBeInTheDocument();
    expect(screen.queryByText('ListingSubmittedPage.heading')).not.toBeInTheDocument();
  });
});
