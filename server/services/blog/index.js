const wordpress = require('../wordpress');
const { sanitizePostContent, toPlainText } = require('./postContent');

/**
 * Blog (client feedback: blog posts written in WordPress, shown on this site at the same naked
 * URLs as today: /blog/ and /{post-slug}/).
 */

const POSTS_PER_PAGE = 12;
const RELATED_POSTS_COUNT = 3;
const WORDS_PER_MINUTE = 220;
const EXCERPT_MAX_LENGTH = 180;
const SEO_DESCRIPTION_MAX_LENGTH = 160;
const SITE_NAME = 'JDM Marketplace Australia';

const truncate = (text, max) => {
  if (text.length <= max) {
    return text;
  }
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,.;:–-]+$/, '')}…`;
};

/**
 * The featured image with the sizes the pages use (card: ~768px wide, hero: full).
 */
const toImage = raw => {
  const media = raw?._embedded?.['wp:featuredmedia']?.[0];
  if (!media?.source_url) {
    return null;
  }
  const sizes = media.media_details?.sizes || {};
  const variants = ['medium', 'medium_large', 'large', 'full']
    .map(name => sizes[name])
    .filter(size => size?.source_url && size.width)
    .map(size => ({ url: size.source_url, width: size.width, height: size.height }));
  const full = {
    url: media.source_url,
    width: media.media_details?.width || null,
    height: media.media_details?.height || null,
  };
  const unique = [...variants, full].filter(
    (v, i, all) => v.width && all.findIndex(o => o.url === v.url) === i
  );
  return {
    url: full.url,
    width: full.width,
    height: full.height,
    alt: toPlainText(media.alt_text || '') || toPlainText(raw.title?.rendered || ''),
    variants: unique.sort((a, b) => a.width - b.width),
  };
};

const toSummary = raw => {
  const title = toPlainText(raw.title?.rendered);
  return {
    id: raw.id,
    slug: raw.slug,
    path: `/${raw.slug}/`,
    title,
    excerpt: truncate(toPlainText(raw.excerpt?.rendered), EXCERPT_MAX_LENGTH),
    publishedAt: raw.date_gmt ? `${raw.date_gmt}Z` : null,
    updatedAt: raw.modified_gmt ? `${raw.modified_gmt}Z` : null,
    image: toImage(raw),
  };
};

/**
 * SEO title and description from Rank Math's head (when its headless support is on).
 */
const parseRankMathHead = head => {
  if (!head) {
    return {};
  }
  const title = head.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  const description = head.match(
    /<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']\s*\/?>/i
  )?.[1];
  return {
    title: title ? toPlainText(title) : undefined,
    description: description ? toPlainText(description) : undefined,
  };
};

/**
 * One page of the blog index, newest first.
 *
 * @param {Object} options
 * @param {number} [options.page]
 * @returns {Promise<{ posts: Array<Object>, page: number, totalPages: number, totalPosts: number }>}
 */
const getBlogPage = async ({ page = 1 } = {}) => {
  const { data, total, totalPages } = await wordpress.listPosts({
    page,
    perPage: POSTS_PER_PAGE,
  });
  return {
    posts: (data || []).map(toSummary),
    page,
    totalPages,
    totalPosts: total,
  };
};

/**
 * One post with its content and a few more posts to read, or null.
 *
 * @param {string} slug
 * @returns {Promise<Object|null>}
 */
const getBlogPost = async slug => {
  const raw = await wordpress.getPostBySlug(slug);
  if (!raw) {
    return null;
  }
  const summary = toSummary(raw);
  const siteOrigin = wordpress.siteOrigin();
  const { html, headings, wordCount } = sanitizePostContent(raw.content?.rendered, {
    siteOrigin,
  });

  const [rankMathHead, related] = await Promise.all([
    wordpress.getRankMathHead(`${siteOrigin}/${slug}/`),
    wordpress
      .listPosts({ perPage: RELATED_POSTS_COUNT, exclude: [raw.id] })
      .then(r => (r.data || []).map(toSummary))
      .catch(() => []),
  ]);
  const rankMath = parseRankMathHead(rankMathHead);

  return {
    ...summary,
    html,
    headings,
    readingMinutes: Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE)),
    seo: {
      title: rankMath.title || `${summary.title} - ${SITE_NAME}`,
      description:
        rankMath.description ||
        truncate(toPlainText(raw.excerpt?.rendered), SEO_DESCRIPTION_MAX_LENGTH),
    },
    related,
  };
};

/**
 * Paths and last-modified dates of all posts, for the sitemap.
 *
 * @returns {Promise<Array<{ path: string, updatedAt: string|null }>>}
 */
const getBlogSitemapEntries = async () => {
  const posts = await wordpress.listAllPostSlugs();
  return posts.map(p => ({
    path: `/${p.slug}/`,
    updatedAt: p.modified_gmt ? `${p.modified_gmt}Z` : null,
  }));
};

module.exports = {
  POSTS_PER_PAGE,
  getBlogPage,
  getBlogPost,
  getBlogSitemapEntries,
  parseRankMathHead,
  toSummary,
};
