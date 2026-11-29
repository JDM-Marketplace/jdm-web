/**
 * WordPress REST API wrapper (the blog is written in WordPress and shown by this app).
 *
 * WORDPRESS_API_URL is the WordPress REST root, e.g. https://cms.jdmmarketplace.com.au/wp-json.
 * Until the domain moves to this app, it can be the current site: https://jdmmarketplace.com.au/wp-json
 *
 * Responses are cached in memory for CACHE_TTL_MS. If WordPress is down, the last good response
 * is served (stale) instead of an error.
 */
const DEFAULT_API_URL = 'https://jdmmarketplace.com.au/wp-json';
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;
const REQUEST_TIMEOUT_MS = 8000;

const POST_SUMMARY_FIELDS = [
  'id',
  'slug',
  'date_gmt',
  'modified_gmt',
  'title',
  'excerpt',
  'featured_media',
  '_links',
  '_embedded',
];
const POST_FIELDS = [...POST_SUMMARY_FIELDS, 'content'];

const apiUrl = () => (process.env.WORDPRESS_API_URL || DEFAULT_API_URL).replace(/\/$/, '');

/**
 * The WordPress site origin, e.g. https://jdmmarketplace.com.au (links in posts point to it).
 *
 * @returns {string}
 */
const siteOrigin = () => new URL(apiUrl()).origin;

// ================ Cache ================ //

const cache = new Map();

const readCache = key => {
  const entry = cache.get(key);
  if (!entry) {
    return null;
  }
  return { ...entry, isFresh: Date.now() - entry.storedAt < CACHE_TTL_MS };
};

const writeCache = (key, value) => {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    // Drop the oldest entry (Map keeps insertion order)
    cache.delete(cache.keys().next().value);
  }
  cache.delete(key);
  cache.set(key, { value, storedAt: Date.now() });
};

/**
 * Exposed for tests.
 */
const clearCache = () => cache.clear();

// ================ Requests ================ //

class WordPressError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'WordPressError';
    this.status = status;
  }
}

const request = async (path, params = {}) => {
  const url = new URL(`${apiUrl()}${path}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value != null && value !== '') {
      url.searchParams.set(key, Array.isArray(value) ? value.join(',') : `${value}`);
    }
  });

  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'JDM Marketplace web' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new WordPressError(`WordPress responded ${response.status} for ${path}`, response.status);
  }
  const data = await response.json();
  return {
    data,
    total: Number(response.headers.get('x-wp-total')) || 0,
    totalPages: Number(response.headers.get('x-wp-totalpages')) || 0,
  };
};

/**
 * Cached request: fresh copy within the TTL, otherwise a new request; the stale copy if the
 * request fails. With options.fallback, a failed request without a stale copy returns (and
 * caches) the fallback instead of throwing.
 */
const cachedRequest = async (path, params, options = {}) => {
  const key = `${path}?${JSON.stringify(params)}`;
  const cached = readCache(key);
  if (cached?.isFresh) {
    return cached.value;
  }
  try {
    const value = await request(path, params);
    writeCache(key, value);
    return value;
  } catch (e) {
    if (cached) {
      return cached.value;
    }
    if ('fallback' in options) {
      writeCache(key, options.fallback);
      return options.fallback;
    }
    throw e;
  }
};

// ================ API ================ //

/**
 * Published posts, newest first, with their featured image.
 *
 * @param {Object} options
 * @param {number} [options.page]
 * @param {number} [options.perPage]
 * @param {string} [options.search]
 * @param {Array<number>} [options.exclude] post ids to leave out
 * @returns {Promise<{ data: Array<Object>, total: number, totalPages: number }>}
 */
const listPosts = ({ page = 1, perPage = 12, search, exclude } = {}) =>
  cachedRequest('/wp/v2/posts', {
    page,
    per_page: perPage,
    search,
    exclude,
    orderby: 'date',
    order: 'desc',
    status: 'publish',
    _embed: 'wp:featuredmedia',
    _fields: POST_SUMMARY_FIELDS,
  });

/**
 * One published post by its slug, or null.
 *
 * @param {string} slug
 * @returns {Promise<Object|null>}
 */
const getPostBySlug = async slug => {
  const { data } = await cachedRequest('/wp/v2/posts', {
    slug,
    status: 'publish',
    _embed: 'wp:featuredmedia',
    _fields: POST_FIELDS,
  });
  return Array.isArray(data) && data.length > 0 ? data[0] : null;
};

/**
 * Slugs and dates of all published posts (sitemap).
 *
 * @returns {Promise<Array<{ slug: string, modified_gmt: string }>>}
 */
const listAllPostSlugs = async () => {
  const fields = { per_page: 100, status: 'publish', _fields: ['slug', 'modified_gmt'] };
  const first = await cachedRequest('/wp/v2/posts', { ...fields, page: 1 });
  const rest = [];
  for (let page = 2; page <= first.totalPages; page++) {
    rest.push(cachedRequest('/wp/v2/posts', { ...fields, page }));
  }
  const pages = await Promise.all(rest);
  return [first, ...pages].flatMap(p => p.data);
};

/**
 * Rank Math's <head> HTML for a post URL (Rank Math > General > Others > "Headless CMS Support"),
 * or null while that setting is off.
 *
 * @param {string} postUrl the post's URL on the WordPress site
 * @returns {Promise<string|null>}
 */
const getRankMathHead = async postUrl => {
  const { data } = await cachedRequest(
    '/rankmath/v1/getHead',
    { url: postUrl },
    { fallback: { data: null } }
  );
  return data?.success && typeof data.head === 'string' ? data.head : null;
};

module.exports = {
  WordPressError,
  clearCache,
  getPostBySlug,
  getRankMathHead,
  listAllPostSlugs,
  listPosts,
  siteOrigin,
};
