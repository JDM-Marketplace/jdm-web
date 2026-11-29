const { redirectToTrailingSlash, trailingSlashUrl } = require('./trailingSlash');
const { redirectLegacyUrls, legacyRedirectUrl } = require('./legacyRedirects');

module.exports = {
  redirectToTrailingSlash,
  trailingSlashUrl,
  redirectLegacyUrls,
  legacyRedirectUrl,
};
