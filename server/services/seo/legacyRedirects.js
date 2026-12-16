/**
 * 301 redirects from the old WordPress site's URLs to their new pages (client's redirect sheet,
 * "MVP" spreadsheet). Every target is the final URL, with its trailing slash, so there is never
 * a redirect chain. Matching ignores letter case and the trailing slash; old query strings are
 * dropped.
 *
 * Not included: /blog/ (the sheet redirects it to itself; the blog does not exist yet).
 * Added: NSW, missing from the sheet's state list.
 */
const CAR_MAKES = ['honda', 'mazda', 'mitsubishi', 'nissan', 'subaru', 'suzuki', 'toyota'];
const PART_MAKES = ['honda', 'mazda', 'mitsubishi', 'nissan', 'subaru', 'toyota', 'universal'];
const STATES = ['vic', 'nsw', 'qld', 'wa', 'nt', 'sa', 'act', 'tas'];

const LEGACY_REDIRECTS = {
  '/sell/': '/p/sell/',
  '/about-us/': '/p/about/',
  '/all-ads/': '/s/',
  '/all-ads/category/mazda-jdm-parts/': '/jdm-parts/mazda/',
  ...Object.fromEntries(CAR_MAKES.map(make => [`/category/${make}/`, `/jdm-cars/${make}/`])),
  ...Object.fromEntries(
    PART_MAKES.map(make => [`/category/${make}-jdm-parts/`, `/jdm-parts/${make}/`])
  ),
  ...Object.fromEntries(STATES.map(state => [`/listing-location/${state}/`, `/${state}/`])),
  ...Object.fromEntries(STATES.map(state => [`/all-ads/listing-location/${state}/`, `/${state}/`])),
};

/**
 * Returns the new URL for an old site URL, or null.
 *
 * @param {string} url request URL (path and query string)
 * @returns {string|null}
 */
const legacyRedirectUrl = url => {
  const path = url.split('?')[0].toLowerCase();
  const withSlash = path.endsWith('/') ? path : `${path}/`;
  return LEGACY_REDIRECTS[withSlash] || null;
};

/**
 * Express middleware: 301 old site URLs to their new pages.
 */
const redirectLegacyUrls = (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  const target = legacyRedirectUrl(req.url);
  return target ? res.redirect(301, target) : next();
};

module.exports = { LEGACY_REDIRECTS, legacyRedirectUrl, redirectLegacyUrls };
