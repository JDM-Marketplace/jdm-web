import React from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import classNames from 'classnames';

import { useConfiguration } from '../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { breadcrumbListSchema } from '../../util/seo';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import { LayoutSingleColumn, Page } from '../../components';

import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';
import NotFoundPage from '../NotFoundPage/NotFoundPage';
import JdmSeoHeader from '../SearchPage/JdmSeoHeader/JdmSeoHeader';

import BlogPostCard from './BlogPostCard';
import css from './BlogPage.module.css';

const pagePath = page => (page > 1 ? `/blog/page/${page}/` : '/blog/');

/**
 * Previous, page numbers and next, as links (crawlable /blog/page/2/ URLs, like WordPress).
 */
const BlogPagination = ({ page, totalPages, intl }) => {
  if (totalPages <= 1) {
    return null;
  }
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <nav className={css.pagination} aria-label={intl.formatMessage({ id: 'BlogPage.pagination' })}>
      {page > 1 ? (
        <Link className={css.pageStep} to={pagePath(page - 1)} rel="prev">
          <span aria-hidden="true">←</span> <FormattedMessage id="BlogPage.previous" />
        </Link>
      ) : (
        <span className={css.pageStepPlaceholder} />
      )}
      <ol className={css.pageNumbers}>
        {pages.map(p => (
          <li key={p}>
            {p === page ? (
              <span className={classNames(css.pageNumber, css.pageCurrent)} aria-current="page">
                {p}
              </span>
            ) : (
              <Link
                className={css.pageNumber}
                to={pagePath(p)}
                aria-label={intl.formatMessage({ id: 'BlogPage.pageLabel' }, { page: p })}
              >
                {p}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {page < totalPages ? (
        <Link className={css.pageStep} to={pagePath(page + 1)} rel="next">
          <FormattedMessage id="BlogPage.next" /> <span aria-hidden="true">→</span>
        </Link>
      ) : (
        <span className={css.pageStepPlaceholder} />
      )}
    </nav>
  );
};

/**
 * Blog index (/blog/, /blog/page/2/): the latest post large, then the others in a grid.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.params route params ({ page })
 * @param {Object} [props.staticContext]
 * @returns {JSX.Element}
 */
const BlogPage = props => {
  const { params = {}, staticContext } = props;
  const intl = useIntl();
  const config = useConfiguration();
  const scrollingDisabled = useSelector(isScrollingDisabled);
  const index = useSelector(state => state.BlogPage?.index);

  const page = Number(params.page || 1);
  const isValidPage = Number.isInteger(page) && page > 0;
  const isNotFound = !isValidPage || index?.error?.status === 404;
  if (isNotFound) {
    return <NotFoundPage staticContext={staticContext} />;
  }

  const isCurrent = index?.page === page;
  const data = isCurrent ? index.data : null;
  const inProgress = !data && (!isCurrent || index.inProgress);
  const hasError = isCurrent && !!index.error;
  const posts = data?.posts || [];
  const [featured, ...rest] = page === 1 ? posts : [null, ...posts];

  const homeLabel = intl.formatMessage({ id: 'JdmSeo.breadcrumbHome' });
  const blogLabel = intl.formatMessage({ id: 'BlogPage.breadcrumb' });
  const breadcrumbs = [{ label: homeLabel, path: '/' }, { label: blogLabel, path: '/blog/' }];
  const title =
    page > 1
      ? intl.formatMessage({ id: 'BlogPage.schemaTitlePaged' }, { page })
      : intl.formatMessage({ id: 'BlogPage.schemaTitle' });
  const description = intl.formatMessage({ id: 'BlogPage.schemaDescription' });

  return (
    <Page
      title={title}
      description={description}
      scrollingDisabled={scrollingDisabled}
      schema={[
        {
          '@context': 'http://schema.org',
          '@type': 'Blog',
          name: intl.formatMessage({ id: 'BlogPage.schemaTitle' }),
          description,
          url: `${config.marketplaceRootURL}${pagePath(page)}`,
        },
        breadcrumbListSchema(breadcrumbs, config.marketplaceRootURL),
      ]}
    >
      <LayoutSingleColumn
        topbar={<TopbarContainer currentPage="BlogPage" />}
        footer={<FooterContainer />}
      >
        <div className={css.root}>
          <JdmSeoHeader
            className={css.header}
            headingClassName={css.pageTitle}
            heading={intl.formatMessage({ id: 'BlogPage.heading' })}
            breadcrumbs={breadcrumbs}
            subheading={
              <p className={css.intro}>
                <FormattedMessage id="BlogPage.intro" />
              </p>
            }
          />

          {inProgress ? (
            <p className={css.status} role="status">
              <FormattedMessage id="BlogPage.loading" />
            </p>
          ) : null}

          {hasError ? (
            <p className={css.error} role="alert">
              <FormattedMessage id="BlogPage.loadError" />
            </p>
          ) : null}

          {featured ? (
            <div className={css.featured}>
              <BlogPostCard post={featured} featured eager />
            </div>
          ) : null}

          {rest.length > 0 ? (
            <ul className={css.grid}>
              {rest.map((post, i) => (
                <li key={post.id} className={css.gridItem}>
                  <BlogPostCard post={post} eager={page > 1 && i < 3} />
                </li>
              ))}
            </ul>
          ) : null}

          {data ? <BlogPagination page={page} totalPages={data.totalPages} intl={intl} /> : null}
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default BlogPage;
