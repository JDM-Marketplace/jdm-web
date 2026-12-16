/**
 * Client's URL rule: page URLs end with a slash, and URLs without it redirect permanently
 * (/p/sell => /p/sell/, /jdm-cars/honda => /jdm-cars/honda/). Canonicals point to the slash
 * version too (src/util/routes.js, withTrailingSlash).
 *
 * Not pages, so left alone: the API, files (anything with an extension, e.g. /static/main.js,
 * /robots.txt, /sitemap-index.xml) and /.well-known.
 */
const EXCLUDED_PREFIXES = ['/api/', '/.well-known/', '/static/'];
const EXCLUDED_PATHS = ['/api', '/.well-known'];

const lastSegment = path => path.slice(path.lastIndexOf('/') + 1);
const isFile = path => /\.[a-z0-9]+$/i.test(lastSegment(path));
const isExcluded = path =>
  EXCLUDED_PATHS.includes(path) || EXCLUDED_PREFIXES.some(prefix => path.startsWith(prefix));

/**
 * Returns the URL with a trailing slash for a page path that has none, or null.
 *
 * @param {string} url request URL (path and query string)
 * @returns {string|null}
 */
const trailingSlashUrl = url => {
  const [path, ...query] = url.split('?');
  // A path starting with // or containing \ would redirect to another host (//evil.example/)
  const isUnsafe = !path.startsWith('/') || path.startsWith('//') || path.includes('\\');
  if (isUnsafe || path.endsWith('/') || isFile(path) || isExcluded(path)) {
    return null;
  }
  return query.length > 0 ? `${path}/?${query.join('?')}` : `${path}/`;
};

/**
 * Express middleware: 301 to the trailing slash version of page URLs.
 */
const redirectToTrailingSlash = (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  const target = trailingSlashUrl(req.url);
  return target ? res.redirect(301, target) : next();
};

module.exports = { trailingSlashUrl, redirectToTrailingSlash };
