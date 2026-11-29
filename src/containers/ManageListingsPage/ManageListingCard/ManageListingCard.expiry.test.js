import React from 'react';
import '@testing-library/jest-dom';

import { getHostedConfiguration, renderWithProviders as render } from '../../../util/testHelpers';
import { createOwnListing, fakeIntl } from '../../../util/testData';

import { ManageListingCard } from './ManageListingCard';

const DAY = 24 * 60 * 60 * 1000;
const noop = () => null;
const config = {
  ...getHostedConfiguration(),
  listingTypes: {
    listingTypes: [
      {
        id: 'free-inquiry',
        transactionProcess: { name: 'default-inquiry', alias: 'default-inquiry/release-1' },
        unitType: 'inquiry',
        defaultListingFields: { price: false },
      },
    ],
  },
};
const publicData = {
  listingType: 'free-inquiry',
  transactionProcessAlias: 'default-inquiry/release-1',
  unitType: 'inquiry',
};

const renderCard = attributes =>
  render(
    <ManageListingCard
      listing={createOwnListing('listing-1', { publicData, ...attributes })}
      intl={fakeIntl}
      isMenuOpen={false}
      onCloseListing={noop}
      onOpenListing={noop}
      onToggleMenu={noop}
    />,
    { config }
  );

describe('ManageListingCard expiry', () => {
  it('shows when a live listing expires', () => {
    const { getByText } = renderCard({
      metadata: { expiresAt: new Date(Date.now() + 60 * DAY).toISOString() },
    });
    expect(getByText('ManageListingCard.expiresOn')).toBeInTheDocument();
  });

  it('counts down the last week', () => {
    const { getByText } = renderCard({
      metadata: { expiresAt: new Date(Date.now() + 3 * DAY).toISOString() },
    });
    expect(getByText('ManageListingCard.expiresInDays')).toBeInTheDocument();
  });

  it('says a closed listing expired, and how to list it again', () => {
    const { getByText } = renderCard({
      state: 'closed',
      metadata: { expiredAt: new Date().toISOString(), closedAt: new Date().toISOString() },
    });
    expect(getByText('ManageListingCard.expiredListing')).toBeInTheDocument();
  });

  it('shows nothing about expiry for a sold listing', () => {
    const { queryByText, getByText } = renderCard({
      state: 'closed',
      publicData: { ...publicData, sold: true },
      metadata: { expiredAt: new Date().toISOString() },
    });
    expect(getByText('ManageListingCard.soldListing')).toBeInTheDocument();
    expect(queryByText('ManageListingCard.expiredListing')).not.toBeInTheDocument();
  });
});
