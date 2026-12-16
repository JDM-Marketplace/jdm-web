import React from 'react';
import loadable from '@loadable/component';

import { bool, object } from 'prop-types';
import { compose } from 'redux';
import { connect } from 'react-redux';
import { withRouter } from 'react-router-dom';

import { fetchFeaturedListings } from '../../ducks/featuredListings.duck';
import { getListingsById } from '../../ducks/marketplaceData.duck';
import { getFeaturedListingsProps } from '../../util/data';
import { useIntl } from '../../util/reactIntl';

import NotFoundPage from '../../containers/NotFoundPage/NotFoundPage';
const PageBuilder = loadable(() =>
  import(/* webpackChunkName: "PageBuilder" */ '../PageBuilder/PageBuilder')
);

// Content pages that start with breadcrumbs (client feedback, Miro): the width of each page's
// content column, and whether its first section is dark.
const BREADCRUMB_PAGES = {
  'how-it-works': { contentWidth: 816 },
  sell: { contentWidth: 816, isDark: true },
  about: { contentWidth: 720 },
  contact: { contentWidth: 720 },
};

const getBreadcrumbs = (pageId, intl) => {
  const page = BREADCRUMB_PAGES[pageId];
  if (!page) {
    return null;
  }
  const items = [
    { label: intl.formatMessage({ id: 'JdmSeo.breadcrumbHome' }), path: '/' },
    { label: intl.formatMessage({ id: `CMSPage.breadcrumb.${pageId}` }), path: `/p/${pageId}/` },
  ];
  return { ...page, items };
};

export const CMSPageComponent = props => {
  const { params, pageAssetsData, inProgress, error } = props;
  const intl = useIntl();
  const pageId = params.pageId || props.pageId;

  if (!inProgress && error?.status === 404) {
    return <NotFoundPage staticContext={props.staticContext} />;
  }

  return (
    <PageBuilder
      pageAssetsData={pageAssetsData?.[pageId]?.data}
      inProgress={inProgress}
      schemaType="Article"
      featuredListings={getFeaturedListingsProps(pageId, props)}
      breadcrumbs={getBreadcrumbs(pageId, intl)}
    />
  );
};

CMSPageComponent.propTypes = {
  pageAssetsData: object,
  inProgress: bool,
};

const mapStateToProps = state => {
  const { pageAssetsData, inProgress, error } = state.hostedAssets || {};
  const featuredListingData = state.featuredListings || {};

  const getListingEntitiesById = listingIds => getListingsById(state, listingIds);

  return { pageAssetsData, featuredListingData, getListingEntitiesById, inProgress, error };
};

const mapDispatchToProps = dispatch => ({
  onFetchFeaturedListings: (sectionId, parentPage, listingImageConfig, allSections) =>
    dispatch(fetchFeaturedListings({ sectionId, parentPage, listingImageConfig, allSections })),
});

// Note: it is important that the withRouter HOC is **outside** the
// connect HOC, otherwise React Router won't rerender any Route
// components since connect implements a shouldComponentUpdate
// lifecycle hook.
//
// See: https://github.com/ReactTraining/react-router/issues/4671
const CMSPage = compose(
  withRouter,
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(CMSPageComponent);

export default CMSPage;
