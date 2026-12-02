import React from 'react';

import { FormattedMessage } from '../../../util/reactIntl';
import { LISTING_STATE_PUBLISHED } from '../../../util/types';
import { isBookingProcessAlias } from '../../../transactions/transaction';

import css from './CardSoldButton.module.css';

// Out-of-stock listings have their own overlay with a close action
const isOutOfStock = listing => {
  const { publicData } = listing.attributes;
  const isBookable = isBookingProcessAlias(publicData?.transactionProcessAlias);
  return !isBookable && listing.currentStock?.attributes?.quantity === 0;
};

/**
 * "Close listing" button at the top right of an active listing's card (client feedback V1 #36),
 * with a tooltip on hover and keyboard focus that says what closing does. "Reactivate Listing"
 * on the closed card brings it back. It replaced the template's "…" menu.
 *
 * @param {Object} props
 * @param {Object} props.listing - The listing (own listing)
 * @param {Object} [props.inProgressListingId] - The listing an action is running for
 * @param {function} props.onCloseListing - Closes the listing
 * @returns {JSX.Element|null}
 */
const CardSoldButton = props => {
  const { listing, inProgressListingId, onCloseListing } = props;
  const isPublished = listing?.attributes?.state === LISTING_STATE_PUBLISHED;

  if (!isPublished || isOutOfStock(listing)) {
    return null;
  }

  const tooltipId = `closeListingTooltip_${listing.id.uuid}`;
  return (
    <div className={css.root}>
      <button
        type="button"
        className={css.button}
        disabled={!!inProgressListingId}
        aria-describedby={tooltipId}
        onClick={() => onCloseListing(listing.id)}
      >
        <FormattedMessage id="ManageListingCard.closeListing" />
      </button>
      <span id={tooltipId} role="tooltip" className={css.tooltip}>
        <FormattedMessage id="ManageListingCard.closeListingTooltip" />
      </span>
    </div>
  );
};

export default CardSoldButton;
