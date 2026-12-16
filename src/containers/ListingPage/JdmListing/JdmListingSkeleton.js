import React from 'react';
import classNames from 'classnames';

import { FormattedMessage } from '../../../util/reactIntl';

import pageCss from './JdmListing.module.css';
import css from './JdmListingSkeleton.module.css';

const Bar = ({ className }) => <span className={classNames(css.bone, className)} />;

/**
 * Placeholder of the JDM listing page while the listing loads: the same column, header, photos,
 * price box and specs, so the page doesn't switch layouts or jump when the listing arrives.
 * (Opening a listing from a card used to show the template's listing page first.)
 *
 * @component
 * @returns {JSX.Element}
 */
const JdmListingSkeleton = () => (
  <div className={pageCss.root} aria-busy="true">
    <p role="status" className={pageCss.visuallyHidden}>
      <FormattedMessage id="ListingPage.loadingListingMessage" />
    </p>
    <div aria-hidden="true">
      <div className={css.header}>
        <Bar className={css.crumbs} />
        <div className={css.titleRow}>
          <Bar className={css.title} />
          <div className={css.actions}>
            <Bar className={css.pill} />
            <Bar className={css.pill} />
          </div>
        </div>
        <Bar className={css.date} />
      </div>

      <Bar className={css.gallery} />

      <div className={css.priceBox}>
        <Bar className={css.price} />
        <div className={css.seller}>
          <Bar className={css.sellerName} />
          <Bar className={css.button} />
        </div>
      </div>

      <div className={css.section}>
        <Bar className={css.heading} />
        <div className={css.specs}>
          {['a', 'b', 'c', 'd', 'e', 'f'].map(key => (
            <Bar key={key} className={css.spec} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default JdmListingSkeleton;
