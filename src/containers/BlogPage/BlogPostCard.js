import React from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames';

import { FormattedMessage } from '../../util/reactIntl';

import css from './BlogPage.module.css';

// Same date on the server and in the browser, whatever their time zones
const dateFormat = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Australia/Sydney',
});

/**
 * "22 Feb 2025" in a <time> element.
 *
 * @param {Object} props
 * @param {string} props.value ISO date
 * @returns {JSX.Element|null}
 */
export const BlogDate = ({ value }) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  return <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>;
};

/**
 * Responsive featured image of a post.
 *
 * @param {Object} props
 * @param {Object} props.image { url, width, height, alt, variants }
 * @param {string} props.sizes <img sizes>
 * @param {boolean} [props.eager] load now (first image on the page)
 * @param {string} [props.className]
 * @returns {JSX.Element}
 */
export const BlogImage = ({ image, sizes, eager = false, className }) => {
  if (!image?.url) {
    return (
      <div className={classNames(css.imagePlaceholder, className)} aria-hidden="true">
        <span>JDM</span>
      </div>
    );
  }
  const srcSet = (image.variants || []).map(v => `${v.url} ${v.width}w`).join(', ');
  return (
    <img
      className={classNames(css.image, className)}
      src={image.url}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      alt=""
      width={image.width || undefined}
      height={image.height || undefined}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
    />
  );
};

/**
 * A post in the blog index or "Keep reading": image, date, title, excerpt. The whole card is
 * clickable through the title link (one link per card for keyboard and screen readers).
 *
 * @component
 * @param {Object} props
 * @param {Object} props.post post summary from the blog API
 * @param {'h2'|'h3'} [props.headingAs]
 * @param {boolean} [props.featured] large card for the latest post
 * @param {boolean} [props.eager] load the image now
 * @returns {JSX.Element}
 */
const BlogPostCard = props => {
  const { post, headingAs: Heading = 'h2', featured = false, eager = false } = props;
  const sizes = featured
    ? '(max-width: 767px) 100vw, 640px'
    : '(max-width: 549px) 100vw, (max-width: 1023px) 50vw, 380px';

  return (
    <article className={classNames(css.card, { [css.featuredCard]: featured })}>
      <div className={css.cardMedia}>
        <BlogImage image={post.image} sizes={sizes} eager={eager} />
      </div>
      <div className={css.cardBody}>
        {featured ? (
          <span className={css.cardLabel}>
            <FormattedMessage id="BlogPage.latest" />
          </span>
        ) : null}
        <Heading className={css.cardTitle}>
          <Link to={post.path} className={css.cardLink}>
            {post.title}
          </Link>
        </Heading>
        {post.excerpt ? <p className={css.cardExcerpt}>{post.excerpt}</p> : null}
        <div className={css.cardFooter}>
          <span className={css.cardDate}>
            <BlogDate value={post.publishedAt} />
          </span>
          <span className={css.cardMore} aria-hidden="true">
            <FormattedMessage id="BlogPage.readArticle" />
            <span className={css.cardArrow}>→</span>
          </span>
        </div>
      </div>
    </article>
  );
};

export default BlogPostCard;
