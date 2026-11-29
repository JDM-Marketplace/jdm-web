const flexIntegrationSdk = require('sharetribe-flex-integration-sdk');

/**
 * Sharetribe Integration API wrapper (server-to-server, full access to marketplace data).
 *
 * Needs an Integration API application (Console > Advanced > Applications) and
 *   SHARETRIBE_INTEGRATION_CLIENT_ID
 *   SHARETRIBE_INTEGRATION_CLIENT_SECRET
 * Domain services call these functions instead of the SDK.
 */

// The Integration API allows a limited number of requests per minute: space them out
const MIN_REQUEST_INTERVAL_MS = 250;

let sdk = null;
let lastRequestAt = 0;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Whether the Integration API keys are set.
 *
 * @returns {boolean}
 */
const isConfigured = () =>
  !!process.env.SHARETRIBE_INTEGRATION_CLIENT_ID &&
  !!process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;

const getSdk = () => {
  if (!isConfigured()) {
    return null;
  }
  if (!sdk) {
    const baseUrl = process.env.REACT_APP_SHARETRIBE_SDK_BASE_URL;
    sdk = flexIntegrationSdk.createInstance({
      clientId: process.env.SHARETRIBE_INTEGRATION_CLIENT_ID,
      clientSecret: process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET,
      ...(baseUrl ? { baseUrl } : {}),
    });
  }
  return sdk;
};

const throttled = async call => {
  const client = getSdk();
  if (!client) {
    throw new Error('Sharetribe Integration API keys are not set');
  }
  const sinceLast = Date.now() - lastRequestAt;
  if (sinceLast < MIN_REQUEST_INTERVAL_MS) {
    await wait(MIN_REQUEST_INTERVAL_MS - sinceLast);
  }
  lastRequestAt = Date.now();
  return call(client);
};

/**
 * One page of listings in the given states (no images or relationships).
 *
 * @param {Object} params
 * @param {Array<string>} params.states e.g. ['published', 'closed']
 * @param {number} params.page
 * @param {number} [params.perPage]
 * @returns {Promise<{ listings: Array<Object>, totalPages: number }>}
 */
const queryListings = async ({ states, page, perPage = 100 }) => {
  const response = await throttled(client =>
    client.listings.query({
      states,
      page,
      perPage,
      'fields.listing': ['title', 'state', 'createdAt', 'metadata'],
    })
  );
  return {
    listings: response.data.data,
    totalPages: response.data.meta?.totalPages || 1,
  };
};

/**
 * Merges keys into the listing's metadata (null removes a key).
 *
 * @param {Object} id listing UUID
 * @param {Object} metadata
 */
const updateListingMetadata = (id, metadata) =>
  throttled(client => client.listings.update({ id, metadata }));

/**
 * Closes a published listing (it leaves search; the author can open it again).
 *
 * @param {Object} id listing UUID
 */
const closeListing = id => throttled(client => client.listings.close({ id }));

module.exports = { closeListing, isConfigured, queryListings, updateListingMetadata };
