/**
 * Keeps a buyer's "Message Seller" text in the browser while they log in or sign up (client
 * feedback V1 #10). One message per listing, in localStorage so it survives a full page load
 * (Google sign-in, a new tab).
 *
 * The text stays for a day, so the box is filled in again if they come back later. It's only
 * sent automatically within an hour of pressing Send: a message must not go out days later, or
 * from whoever logs in next on a shared computer.
 *
 * Every function is safe to call where storage is blocked (it then keeps nothing).
 */

const STORAGE_KEY = 'jdm-kept-messages';
export const KEPT_MESSAGE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const KEPT_MESSAGE_SEND_MAX_AGE_MS = 60 * 60 * 1000;
const MAX_KEPT_MESSAGES = 10;

const readAll = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
};

const writeAll = all => {
  try {
    if (Object.keys(all).length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    }
    return true;
  } catch (e) {
    return false;
  }
};

// Drops expired messages and keeps the newest few
const pruned = (all, now) =>
  Object.fromEntries(
    Object.entries(all)
      .filter(
        ([, kept]) =>
          typeof kept?.message === 'string' &&
          typeof kept.savedAt === 'number' &&
          now - kept.savedAt <= KEPT_MESSAGE_MAX_AGE_MS
      )
      .sort(([, a], [, b]) => b.savedAt - a.savedAt)
      .slice(0, MAX_KEPT_MESSAGES)
  );

/**
 * Keeps the message for a listing.
 *
 * @param {string} listingId listing uuid
 * @param {string} message
 * @param {Object} [options]
 * @param {boolean} [options.sendRequested] the buyer pressed Send (send it once they're signed in)
 * @param {number} [now]
 * @returns {boolean} whether it could be kept
 */
export const keepMessage = (listingId, message, options = {}, now = Date.now()) => {
  if (typeof window === 'undefined' || !listingId) {
    return false;
  }
  const all = pruned(readAll(), now);
  all[listingId] = {
    message,
    savedAt: now,
    sendRequestedAt: options.sendRequested ? now : null,
  };
  return writeAll(pruned(all, now));
};

/**
 * The kept message for a listing, or null.
 *
 * @param {string} listingId listing uuid
 * @param {number} [now]
 * @returns {null|{ message: string, sendPending: boolean }}
 */
export const getKeptMessage = (listingId, now = Date.now()) => {
  if (typeof window === 'undefined' || !listingId) {
    return null;
  }
  const kept = pruned(readAll(), now)[listingId];
  if (!kept) {
    return null;
  }
  const sendPending =
    typeof kept.sendRequestedAt === 'number' &&
    now - kept.sendRequestedAt <= KEPT_MESSAGE_SEND_MAX_AGE_MS;
  return { message: kept.message, sendPending };
};

/**
 * Keeps the text but no longer sends it automatically (e.g. sending has started).
 *
 * @param {string} listingId listing uuid
 */
export const markKeptMessageHandled = listingId => {
  if (typeof window === 'undefined' || !listingId) {
    return;
  }
  const all = readAll();
  if (all[listingId]) {
    all[listingId] = { ...all[listingId], sendRequestedAt: null };
    writeAll(all);
  }
};

/**
 * Forgets the kept message for a listing.
 *
 * @param {string} listingId listing uuid
 */
export const clearKeptMessage = listingId => {
  if (typeof window === 'undefined' || !listingId) {
    return;
  }
  const all = readAll();
  if (all[listingId]) {
    delete all[listingId];
    writeAll(all);
  }
};
