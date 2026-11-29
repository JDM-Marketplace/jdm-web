import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useHistory } from 'react-router-dom';

import { useConfiguration } from '../../context/configurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { breadcrumbListSchema } from '../../util/seo';
import { isScrollingDisabled } from '../../ducks/ui.duck';
import { LayoutSingleColumn, Page } from '../../components';

import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';
import NotFoundPage from '../NotFoundPage/NotFoundPage';
import JdmSeoHeader from '../SearchPage/JdmSeoHeader/JdmSeoHeader';
import ShareListingButton from '../ListingPage/JdmListing/ShareListingButton';
import BlogPostCard, { BlogDate, BlogImage } from '../BlogPage/BlogPostCard';

import css from './BlogPostPage.module.css';

const SAFETY_TIP_IDS = [
  'BlogPostPage.tipPublicPlace',
  'BlogPostPage.tipCheckItem',
  'BlogPostPage.tipPayAfter',
];

const TableOfContents = ({ headings, idPrefix, activeId }) => (
  <ol className={css.tocList}>
    {headings.map(h => (
      <li key={`${idPrefix}-${h.id}`}>
        <a
          href={`#${h.id}`}
          className={css.tocLink}
          aria-current={h.id === activeId ? 'location' : undefined}
        >
          {h.text}
        </a>
      </li>
    ))}
  </ol>
);

/**
 * The id of the section being read: the last h2 above the upper part of the screen.
 */
const useActiveHeading = headings => {
  const [activeId, setActiveId] = useState(null);
  const ids = (headings || []).map(h => h.id).join(' ');

  useEffect(() => {
    if (!ids || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return undefined;
    }
    const elements = ids
      .split(' ')
      .map(id => document.getElementById(id))
      .filter(Boolean);
    const visible = new Map();
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => visible.set(entry.target.id, entry.isIntersecting));
        const firstVisible = elements.find(el => visible.get(el.id));
        if (firstVisible) {
          setActiveId(firstVisible.id);
        }
      },
      { rootMargin: '-80px 0px -60% 0px' }
    );
    elements.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [ids]);

  return activeId;
};

/**
 * Sidebar: "On this page" (desktop) and safety tips.
 */
const BlogAside = ({ headings, activeHeadingId, tocLabel }) => (
  <aside className={css.aside}>
    {headings.length > 0 ? (
      <nav className={css.tocDesktop} aria-label={tocLabel}>
        <p className={css.asideTitle}>{tocLabel}</p>
        <TableOfContents headings={headings} idPrefix="d" activeId={activeHeadingId} />
      </nav>
    ) : null}
    <section className={css.tips} aria-labelledby="blog-safety-tips">
      <h2 id="blog-safety-tips" className={css.asideTitle}>
        <FormattedMessage id="BlogPostPage.safetyTitle" />
      </h2>
      <ul className={css.tipList}>
        {SAFETY_TIP_IDS.map(id => (
          <li key={id}>
            <FormattedMessage id={id} />
          </li>
        ))}
      </ul>
    </section>
  </aside>
);

/**
 * Red band after the article: browse cars or sell.
 */
const BlogCta = () => (
  <section className={css.cta} aria-labelledby="blog-cta-title">
    <div>
      <h2 id="blog-cta-title" className={css.ctaTitle}>
        <FormattedMessage id="BlogPostPage.ctaTitle" />
      </h2>
      <p className={css.ctaText}>
        <FormattedMessage id="BlogPostPage.ctaText" />
      </p>
    </div>
    <div className={css.ctaActions}>
      <Link to="/jdm-cars/" className={css.ctaPrimary}>
        <FormattedMessage id="BlogPostPage.ctaBrowse" />
      </Link>
      <Link to="/p/sell/" className={css.ctaSecondary}>
        <FormattedMessage id="BlogPostPage.ctaSell" />
      </Link>
    </div>
  </section>
);

/**
 * "Keep reading": the latest other posts.
 */
const RelatedPosts = ({ posts }) =>
  posts?.length > 0 ? (
    <section className={css.related} aria-labelledby="blog-related-title">
      <div className={css.relatedHeader}>
        <h2 id="blog-related-title" className={css.relatedTitle}>
          <FormattedMessage id="BlogPostPage.keepReading" />
        </h2>
        <Link to="/blog/" className={css.allPosts}>
          <FormattedMessage id="BlogPostPage.allArticles" />
        </Link>
      </div>
      <ul className={css.relatedGrid}>
        {posts.map(r => (
          <li key={r.id}>
            <BlogPostCard post={r} headingAs="h3" />
          </li>
        ))}
      </ul>
    </section>
  ) : null;

/**
 * A blog post (/{post-slug}/, the same URL as on the old WordPress site). The HTML is cleaned on
 * the server (server/services/blog/postContent.js) before it reaches the page.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.params route params ({ slug })
 * @param {Object} [props.staticContext]
 * @returns {JSX.Element}
 */
const BlogPostPage = props => {
  const { params = {}, staticContext } = props;
  const intl = useIntl();
  const config = useConfiguration();
  const history = useHistory();
  const scrollingDisabled = useSelector(isScrollingDisabled);
  const entry = useSelector(state => state.BlogPage?.posts?.[params.slug]);
  const post = entry?.post;
  const activeHeadingId = useActiveHeading(post?.headings);

  if (entry?.error?.status === 404) {
    return <NotFoundPage staticContext={staticContext} />;
  }

  const homeLabel = intl.formatMessage({ id: 'JdmSeo.breadcrumbHome' });
  const blogLabel = intl.formatMessage({ id: 'BlogPage.breadcrumb' });
  const breadcrumbs = post
    ? [
        { label: homeLabel, path: '/' },
        { label: blogLabel, path: '/blog/' },
        { label: post.title, path: post.path },
      ]
    : [{ label: homeLabel, path: '/' }, { label: blogLabel, path: '/blog/' }];

  // Links to other pages of the site open in the app, without a full page load
  const handleArticleClick = e => {
    const link = e.target.closest?.('a');
    const href = link?.getAttribute('href');
    const isPlainClick = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    if (href && href.startsWith('/') && !href.startsWith('//') && isPlainClick && !link.target) {
      e.preventDefault();
      history.push(href);
    }
  };

  if (!post) {
    return (
      <Page title={blogLabel} scrollingDisabled={scrollingDisabled}>
        <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
          <div className={css.root}>
            <JdmSeoHeader heading={blogLabel} breadcrumbs={breadcrumbs} />
            <p className={entry?.error ? css.error : css.status} role="status">
              <FormattedMessage
                id={entry?.error ? 'BlogPostPage.loadError' : 'BlogPostPage.loading'}
              />
            </p>
          </div>
        </LayoutSingleColumn>
      </Page>
    );
  }

  const url = `${config.marketplaceRootURL}${post.path}`;
  const updatedAt =
    post.updatedAt && post.publishedAt && post.updatedAt > post.publishedAt
      ? post.updatedAt
      : post.publishedAt;
  const image = post.image;
  const socialImages = image?.url
    ? [{ name: 'facebook', url: image.url, width: image.width, height: image.height }]
    : undefined;
  const hasToc = post.headings?.length > 1;

  const articleSchema = {
    '@context': 'http://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seo?.description,
    mainEntityOfPage: url,
    datePublished: post.publishedAt,
    dateModified: updatedAt,
    ...(image?.url ? { image: [image.url] } : {}),
    author: {
      '@type': 'Organization',
      name: config.marketplaceName,
      url: config.marketplaceRootURL,
    },
    publisher: {
      '@type': 'Organization',
      name: config.marketplaceName,
      url: config.marketplaceRootURL,
    },
  };

  return (
    <Page
      title={post.seo?.title || post.title}
      description={post.seo?.description}
      scrollingDisabled={scrollingDisabled}
      openGraphType="article"
      published={post.publishedAt}
      updated={updatedAt}
      facebookImages={socialImages}
      twitterImages={socialImages}
      schema={[articleSchema, breadcrumbListSchema(breadcrumbs, config.marketplaceRootURL)]}
    >
      <LayoutSingleColumn topbar={<TopbarContainer />} footer={<FooterContainer />}>
        <div className={css.root}>
          <JdmSeoHeader
            className={css.header}
            headingClassName={css.title}
            heading={post.title}
            breadcrumbs={breadcrumbs}
            actions={<ShareListingButton url={url} title={post.title} />}
            subheading={
              <p className={css.meta}>
                <BlogDate value={post.publishedAt} />
                <span className={css.metaDot} aria-hidden="true">
                  ·
                </span>
                <FormattedMessage
                  id="BlogPostPage.readingTime"
                  values={{ minutes: post.readingMinutes }}
                />
              </p>
            }
          />

          {image?.url ? (
            <div className={css.hero}>
              <BlogImage
                image={image}
                sizes="(max-width: 1188px) 100vw, 1140px"
                eager
                className={css.heroImage}
              />
            </div>
          ) : null}

          <div className={css.layout}>
            <div className={css.main}>
              {hasToc ? (
                <details className={css.tocMobile}>
                  <summary className={css.tocSummary}>
                    <FormattedMessage id="BlogPostPage.onThisPage" />
                  </summary>
                  <TableOfContents headings={post.headings} idPrefix="m" />
                </details>
              ) : null}

              {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
              <div
                className={css.content}
                onClick={handleArticleClick}
                // The HTML is sanitised on the server (allowlisted tags, YouTube-only iframes)
                dangerouslySetInnerHTML={{ __html: post.html }}
              />
            </div>

            <BlogAside
              headings={hasToc ? post.headings : []}
              activeHeadingId={activeHeadingId}
              tocLabel={intl.formatMessage({ id: 'BlogPostPage.onThisPage' })}
            />
          </div>

          <BlogCta />
          <RelatedPosts posts={post.related} />
        </div>
      </LayoutSingleColumn>
    </Page>
  );
};

export default BlogPostPage;
