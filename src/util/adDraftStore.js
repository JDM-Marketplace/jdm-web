/**
 * Keeps a signed-out seller's ad in the browser (IndexedDB) until they have an account
 * (client feedback V1 #11): the form values, the photos and whether they already pressed Submit.
 * Sharetribe only accepts photo uploads from signed-in users, so the photos wait here too.
 *
 * Photos are stored as File objects in their own store, so typing in the form doesn't rewrite
 * them. A draft is dropped after 7 days. Every function rejects when the browser can't store
 * data (e.g. some private windows); callers treat that as "not saved".
 */
import { types as sdkTypes } from './sdkLoader';

const { Money } = sdkTypes;

const DB_NAME = 'jdm-ad-draft';
const DB_VERSION = 1;
const META_STORE = 'meta';
const IMAGE_STORE = 'images';
const META_KEY = 'current';

export const AD_DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// A signed-out seller's Submit is only carried out on their return within this time. After
// that the ad is still there, but they press Submit themselves (an ad must not send itself
// days later, or for whoever logs in next on a shared computer).
export const AD_DRAFT_SUBMIT_MAX_AGE_MS = 60 * 60 * 1000;

/**
 * Whether a Submit pressed while signed out should still be carried out.
 *
 * @param {Object} stored the stored draft
 * @param {number} [now]
 * @returns {boolean}
 */
export const isAdDraftSubmitPending = (stored, now = Date.now()) =>
  !!stored?.submitRequested &&
  typeof stored.submitRequestedAt === 'number' &&
  now - stored.submitRequestedAt <= AD_DRAFT_SUBMIT_MAX_AGE_MS;

// Form values that are never stored: photos are stored separately, addImage is the file input.
const SKIPPED_VALUE_KEYS = ['images', 'addImage'];

/**
 * Form values as plain data for storage. Price (Money) becomes { amount, currency } and the
 * photos become their ids, in the order the seller arranged them.
 *
 * @param {Object} values ad form values
 * @returns {Object}
 */
export const adDraftValuesToStore = (values = {}) => {
  const { price, images = [] } = values;
  const rest = Object.fromEntries(
    Object.entries(values).filter(([key]) => !SKIPPED_VALUE_KEYS.includes(key) && key !== 'price')
  );
  const priceMaybe =
    price && typeof price.amount === 'number'
      ? { price: { amount: price.amount, currency: price.currency } }
      : {};
  return {
    values: { ...rest, ...priceMaybe },
    imageOrder: images.map(image => `${image?.id?.uuid || image?.id}`),
  };
};

/**
 * Stored values back as form values (price as Money again).
 *
 * @param {Object} storedValues
 * @returns {Object}
 */
export const adDraftValuesFromStore = (storedValues = {}) => {
  const { price, ...rest } = storedValues;
  const priceMaybe =
    price && typeof price.amount === 'number'
      ? { price: new Money(price.amount, price.currency) }
      : {};
  return { ...rest, ...priceMaybe };
};

/**
 * Stored photos in the seller's order. Photos missing from the order go last.
 *
 * @param {Array<{ id: string }>} images
 * @param {Array<string>} order
 * @returns {Array}
 */
export const orderAdDraftImages = (images = [], order = []) => {
  const position = id => {
    const index = order.indexOf(id);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  return [...images].sort((a, b) => position(a.id) - position(b.id));
};

/**
 * Whether a stored draft is too old to offer back.
 *
 * @param {number} savedAt timestamp
 * @param {number} [now]
 * @returns {boolean}
 */
export const isAdDraftExpired = (savedAt, now = Date.now()) =>
  typeof savedAt !== 'number' || now - savedAt > AD_DRAFT_MAX_AGE_MS;

// ================ IndexedDB ================ //

const openDb = () =>
  new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
      if (!db.objectStoreNames.contains(IMAGE_STORE)) {
        db.createObjectStore(IMAGE_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('IndexedDB is blocked'));
  });

// Runs `work(stores)` in one transaction and resolves with its result once it's committed.
const withStores = (mode, work) =>
  openDb().then(
    db =>
      new Promise((resolve, reject) => {
        const tx = db.transaction([META_STORE, IMAGE_STORE], mode);
        const stores = { meta: tx.objectStore(META_STORE), images: tx.objectStore(IMAGE_STORE) };
        let result;
        Promise.resolve(work(stores))
          .then(r => {
            result = r;
          })
          .catch(e => {
            tx.abort();
            reject(e);
          });
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error('IndexedDB transaction aborted'));
        };
      })
  );

const requestToPromise = request =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * Clears the stored draft (values and photos).
 *
 * @returns {Promise<void>}
 */
export const clearAdDraft = () =>
  withStores('readwrite', ({ meta, images }) => {
    meta.clear();
    images.clear();
  });

/**
 * The stored draft, or null when there is none or it's older than 7 days.
 *
 * @returns {Promise<null|{ values: Object, images: Array<{ id: string, file: File }>, submitRequested: boolean, savedAt: number }>}
 */
export const loadAdDraft = () =>
  withStores('readonly', ({ meta, images }) =>
    Promise.all([requestToPromise(meta.get(META_KEY)), requestToPromise(images.getAll())])
  ).then(([stored, storedImages]) => {
    if (!stored && (!storedImages || storedImages.length === 0)) {
      return null;
    }
    if (isAdDraftExpired(stored?.savedAt)) {
      return clearAdDraft().then(() => null);
    }
    const ordered = orderAdDraftImages(storedImages || [], stored?.imageOrder || []);
    return {
      values: adDraftValuesFromStore(stored?.values || {}),
      images: ordered.map(({ id, file }) => ({ id, file })),
      submitRequested: isAdDraftSubmitPending(stored),
      savedAt: stored?.savedAt,
    };
  });

/**
 * Saves the form values (and photo order). Keeps `submitRequested` unless it's given.
 *
 * @param {Object} values ad form values
 * @param {Object} [options]
 * @param {boolean} [options.submitRequested] the seller pressed Submit while signed out
 * @returns {Promise<void>}
 */
export const saveAdDraftValues = (values, options = {}) =>
  withStores('readwrite', ({ meta }) =>
    requestToPromise(meta.get(META_KEY)).then(existing => {
      const { values: storedValues, imageOrder } = adDraftValuesToStore(values);
      const submitRequested =
        typeof options.submitRequested === 'boolean'
          ? options.submitRequested
          : !!existing?.submitRequested;
      const submitRequestedAt = options.submitRequested
        ? Date.now()
        : submitRequested
        ? existing?.submitRequestedAt
        : null;
      meta.put(
        {
          savedAt: Date.now(),
          values: storedValues,
          imageOrder,
          submitRequested,
          submitRequestedAt,
        },
        META_KEY
      );
    })
  );

/**
 * Marks that the stored draft's Submit was handled (or not).
 *
 * @param {boolean} submitRequested
 * @returns {Promise<void>}
 */
export const setAdDraftSubmitRequested = submitRequested =>
  withStores('readwrite', ({ meta }) =>
    requestToPromise(meta.get(META_KEY)).then(existing => {
      if (existing) {
        meta.put(
          { ...existing, submitRequested, submitRequestedAt: submitRequested ? Date.now() : null },
          META_KEY
        );
      }
    })
  );

/**
 * Stores one photo.
 *
 * @param {string} id the photo's temporary id in the form
 * @param {File} file
 * @returns {Promise<void>}
 */
export const saveAdDraftImage = (id, file) =>
  withStores('readwrite', ({ meta, images }) =>
    requestToPromise(meta.get(META_KEY)).then(existing => {
      images.put({ id: `${id}`, file });
      // A draft that only has photos so far still needs a timestamp to expire
      if (!existing) {
        meta.put(
          { savedAt: Date.now(), values: {}, imageOrder: [], submitRequested: false },
          META_KEY
        );
      }
    })
  );

/**
 * Removes one stored photo.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
export const removeAdDraftImage = id =>
  withStores('readwrite', ({ images }) => {
    images.delete(`${id}`);
  });
