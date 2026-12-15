const { redirectToTrailingSlash, trailingSlashUrl } = require('./trailingSlash');
const { redirectLegacyUrls, legacyRedirectUrl } = require('./legacyRedirects');
const { respondGoneForRemovedUrls, isGoneUrl } = require('./goneUrls');

module.exports = {
  redirectToTrailingSlash,
  trailingSlashUrl,
  redirectLegacyUrls,
  legacyRedirectUrl,
  respondGoneForRemovedUrls,
  isGoneUrl,
};
