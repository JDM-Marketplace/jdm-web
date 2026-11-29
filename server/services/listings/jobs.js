const sharetribe = require('../sharetribe');
const { runListingExpiry } = require('./expiry');

/**
 * Background jobs for listings, started from server/index.js.
 *
 * Listing expiry runs once a day when
 *   LISTING_EXPIRY_ENABLED=true           (off by default: run it on one server only)
 *   SHARETRIBE_INTEGRATION_CLIENT_ID/_SECRET are set
 * LISTING_EXPIRY_DRY_RUN=true only logs what it would change.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 2 * 60 * 1000;

let running = false;

const runOnce = async () => {
  if (running) {
    return;
  }
  running = true;
  const dryRun = process.env.LISTING_EXPIRY_DRY_RUN === 'true';
  try {
    const summary = await runListingExpiry({ dryRun });
    console.log(`[listing-expiry] ${dryRun ? 'dry run ' : ''}done`, summary);
  } catch (e) {
    console.error('[listing-expiry] failed', e);
  } finally {
    running = false;
  }
};

/**
 * Starts the daily listing expiry job (if enabled).
 *
 * @returns {boolean} whether it started
 */
const startListingJobs = () => {
  if (process.env.LISTING_EXPIRY_ENABLED !== 'true') {
    return false;
  }
  if (!sharetribe.isConfigured()) {
    console.warn('[listing-expiry] not started: Integration API keys are not set');
    return false;
  }
  setTimeout(runOnce, FIRST_RUN_DELAY_MS).unref();
  setInterval(runOnce, DAY_MS).unref();
  console.log('[listing-expiry] scheduled: daily');
  return true;
};

module.exports = { runOnce, startListingJobs };
