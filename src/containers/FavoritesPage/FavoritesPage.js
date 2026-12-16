import React from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { parse } from '../../util/urlHelpers';
import { getListingsById } from '../../ducks/marketplaceData.duck';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import {
  LayoutSingleColumn,
  ListingCard,
  NamedLink,
  Page,
  PaginationLinks,
} from '../../components';

import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';

import css from './FavoritesPage.module.css';

const renderSizes = ['(max-width: 549px) 100vw', '(max-width: 1023px) 50vw', '33vw'].join(', ');

/**
 * Favourites (client feedback: "see all favourited listings"): the listings the user saved
 * with the heart. Logged-in users only (route auth), hidden from search engines.
 *
 * @component
 * @returns {JSX.Element}
 */
const FavoritesPage = () => {
  const intl = useIntl();
  const location = useLocation();
  const scrollingDisabled = useSelector(isScrollingDisabled);
  const { currentPageResultIds, pagination, queryInProgress, queryError } = useSelector(
    state => state.FavoritesPage
  );
  const listings = useSelector(state => getListingsById(state, currentPageResultIds));
  const isLoaded = !queryInProgress && !queryError && !!pagination;
  const totalItems = pagination?.totalItems || 0;
  const hasPages = isLoaded && pagination.totalPages > 1;

  return (
    <Page
      title={intl.formatMessage({ id: 'FavoritesPage.title' })}
      scrollingDisabled={scrollingDisabled}
      noIndex
    >
      <LayoutSingleColumn
        topbar={<TopbarContainer currentPage="FavoritesPage" />}
        footer={<FooterContainer />}
      >
        <div className={css.root}>
          <h1 className={css.heading}>
            <FormattedMessage id="FavoritesPage.heading" />
          </h1>

          <div role="status" className={css.summary}>
            {queryInProgress ? <FormattedMessage id="FavoritesPage.loading" /> : null}
            {isLoaded && totalItems > 0 ? (
              <FormattedMessage id="FavoritesPage.count" values={{ count: totalItems }} />
            ) : null}
          </div>

          {queryError ? (
            <p className={css.error}>
              <FormattedMessage id="FavoritesPage.queryError" />
            </p>
          ) : null}

          {isLoaded && totalItems === 0 ? (
            <div className={css.empty}>
              <p className={css.emptyTitle}>
                <FormattedMessage id="FavoritesPage.emptyTitle" />
              </p>
              <p className={css.emptyText}>
                <FormattedMessage id="FavoritesPage.emptyText" />
              </p>
              <NamedLink name="SearchPage" className={css.browseLink}>
                <FormattedMessage id="FavoritesPage.browse" />
              </NamedLink>
            </div>
          ) : null}

          {listings.length > 0 ? (
            <ul className={css.cards}>
              {listings.map(listing => (
                <li key={listing.id.uuid} className={css.card}>
                  <ListingCard listing={listing} renderSizes={renderSizes} />
                </li>
              ))}
            </ul>
          ) : null}

          {hasPages ? (
            <PaginationLinks
              className={css.pagination}
              pageName="FavoritesPage"
              pageSearchParams={parse(location.search)}
              pagination={pagination}
            />
          ) : null}
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default FavoritesPage;
