import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';

import FavoriteButton from './FavoriteButton';

const { screen, userEvent } = testingLibrary;

const currentUser = favorites => ({
  id: { uuid: 'user-1' },
  type: 'currentUser',
  attributes: { profile: { privateData: { favorites } } },
});

describe('FavoriteButton', () => {
  afterEach(() => window.sessionStorage.clear());

  it('sends logged-out visitors to log in and remembers the listing', async () => {
    const user = userEvent.setup();
    render(<FavoriteButton listingId="listing-1" listingTitle="R34" />, {
      initialState: { user: { currentUser: null } },
    });

    await user.click(screen.getByRole('button', { name: 'FavoriteButton.save' }));

    expect(window.sessionStorage.getItem('jdmPendingFavorite')).toEqual('listing-1');
  });

  it('shows Saved for a saved listing, and names the card heart by its action', () => {
    render(
      <>
        <FavoriteButton listingId="listing-1" listingTitle="R34" />
        <FavoriteButton listingId="listing-2" listingTitle="Silvia" variant="icon" />
      </>,
      { initialState: { user: { currentUser: currentUser(['listing-1']) } } }
    );

    expect(screen.getByRole('button', { name: 'FavoriteButton.saved' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'FavoriteButton.add' })).toBeInTheDocument();
  });
});
