const sharetribe = require('../sharetribe');
const log = require('../../log');

/**
 * Listings expire 120 days after they go live (client: "Your listing stays active for 120 days
 * before automatically expiring"). A daily job keeps an expiry date in each listing's metadata
 * (only the Integration API can write it) and closes listings past it. Sellers open them again
 * from "Your listings" for another 120 days.
 *
 * Listing metadata:
 *   expiresAt  ISO date the listing closes
 *   expiredAt  ISO date the job closed it (cleared when it is open again)
 *   closedAt   ISO date the job first saw it closed (sold, closed by hand or expired)
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const LIFETIME_DAYS = 120;
// A listing created this recently counts from when the job first sees it live (approval can
// take a few days), older ones from their creation date
const NEW_LISTING_DAYS = 14;
// Listings already past 120 days when the job starts get this much time before closing
const GRACE_DAYS = 7;

const iso = ms => new Date(ms).toISOString();
const time = value => {
  const ms = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(ms) ? null : ms;
};

/**
 * What the job does with one listing.
 *
 * @param {Object} listing listing entity (attributes.state, createdAt, metadata)
 * @param {number} now current time (ms)
 * @returns {null|{ type: 'metadata', metadata: Object }|{ type: 'close', metadata: Object }}
 */
const planListingExpiry = (listing, now) => {
  const { state, createdAt, metadata = {} } = listing.attributes || {};
  const expiresAt = time(metadata.expiresAt);
  const createdAtMs = time(createdAt) || now;

  if (state === 'closed') {
    return metadata.closedAt ? null : { type: 'metadata', metadata: { closedAt: iso(now) } };
  }
  if (state !== 'published') {
    return null;
  }

  // Open again after being closed: another 120 days if its time was up
  if (metadata.closedAt) {
    const renew = !expiresAt || expiresAt <= now;
    return {
      type: 'metadata',
      metadata: {
        closedAt: null,
        expiredAt: null,
        ...(renew ? { expiresAt: iso(now + LIFETIME_DAYS * DAY_MS) } : {}),
      },
    };
  }

  if (!expiresAt) {
    const isNew = now - createdAtMs < NEW_LISTING_DAYS * DAY_MS;
    const from = isNew ? now : createdAtMs;
    const target = Math.max(from + LIFETIME_DAYS * DAY_MS, now + GRACE_DAYS * DAY_MS);
    return { type: 'metadata', metadata: { expiresAt: iso(target) } };
  }

  if (expiresAt <= now) {
    return { type: 'close', metadata: { expiredAt: iso(now), closedAt: iso(now) } };
  }
  return null;
};

/**
 * Goes through all published and closed listings once.
 *
 * @param {Object} [options]
 * @param {boolean} [options.dryRun] only log what would change
 * @param {number} [options.now]
 * @returns {Promise<{ checked: number, updated: number, closed: number, failed: number }>}
 */
const runListingExpiry = async ({ dryRun = false, now = Date.now() } = {}) => {
  const summary = { checked: 0, updated: 0, closed: 0, failed: 0 };
  let page = 1;
  let totalPages = 1;

  do {
    // eslint-disable-next-line no-await-in-loop
    const result = await sharetribe.queryListings({ states: ['published', 'closed'], page });
    totalPages = result.totalPages;

    for (const listing of result.listings) {
      summary.checked += 1;
      const action = planListingExpiry(listing, now);
      if (!action) {
        continue;
      }
      const id = listing.id;
      if (dryRun) {
        console.log(`[listing-expiry] dry run: ${action.type} ${id.uuid}`, action.metadata);
        continue;
      }
      try {
        if (action.type === 'close') {
          // Record the expiry first, so a failed close is retried with the right data
          // eslint-disable-next-line no-await-in-loop
          await sharetribe.updateListingMetadata(id, action.metadata);
          // eslint-disable-next-line no-await-in-loop
          await sharetribe.closeListing(id);
          summary.closed += 1;
        } else {
          // eslint-disable-next-line no-await-in-loop
          await sharetribe.updateListingMetadata(id, action.metadata);
          summary.updated += 1;
        }
      } catch (e) {
        summary.failed += 1;
        log.error(e, 'listing-expiry-failed', { listingId: id.uuid, action: action.type });
      }
    }
    page += 1;
  } while (page <= totalPages);

  return summary;
};

module.exports = { GRACE_DAYS, LIFETIME_DAYS, planListingExpiry, runListingExpiry };
