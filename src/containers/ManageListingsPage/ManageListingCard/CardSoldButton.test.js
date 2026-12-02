import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../../util/testHelpers';
import { createOwnListing } from '../../../util/testData';

import CardSoldButton from './CardSoldButton';

const { fireEvent } = testingLibrary;

const listing = state =>
  createOwnListing('listing-1', {
    title: '1985 Mazda RX-7',
    state,
    publicData: { transactionProcessAlias: 'default-inquiry/release-1' },
  });

describe('CardSoldButton', () => {
  it('closes an active listing', () => {
    const onCloseListing = jest.fn();
    const { getByRole } = render(
      <CardSoldButton listing={listing('published')} onCloseListing={onCloseListing} />
    );
    const button = getByRole('button', { name: 'ManageListingCard.closeListing' });
    // The tooltip says what closing does
    expect(button).toHaveAccessibleDescription('ManageListingCard.closeListingTooltip');
    fireEvent.click(button);
    expect(onCloseListing).toHaveBeenCalledWith(expect.objectContaining({ uuid: 'listing-1' }));
  });

  it('is disabled while an action runs', () => {
    const { getByRole } = render(
      <CardSoldButton
        listing={listing('published')}
        inProgressListingId={{ uuid: 'listing-1' }}
        onCloseListing={jest.fn()}
      />
    );
    expect(getByRole('button')).toBeDisabled();
  });

  it('is not shown on closed, draft or pending listings', () => {
    ['closed', 'draft', 'pendingApproval'].forEach(state => {
      const { queryByRole, unmount } = render(
        <CardSoldButton listing={listing(state)} onCloseListing={jest.fn()} />
      );
      expect(queryByRole('button')).not.toBeInTheDocument();
      unmount();
    });
  });
});
