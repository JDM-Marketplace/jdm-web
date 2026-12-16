import { types as sdkTypes } from './sdkLoader';
import {
  AD_DRAFT_MAX_AGE_MS,
  adDraftValuesFromStore,
  adDraftValuesToStore,
  AD_DRAFT_SUBMIT_MAX_AGE_MS,
  isAdDraftExpired,
  isAdDraftSubmitPending,
  loadAdDraft,
  orderAdDraftImages,
} from './adDraftStore';

const { Money } = sdkTypes;

describe('adDraftStore', () => {
  it('stores form values as plain data and the photos as their order', () => {
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    const stored = adDraftValuesToStore({
      title: '1999 Nissan Silvia S15',
      price: new Money(2500000, 'AUD'),
      pub_make: 'nissan',
      images: [{ id: 'b.jpg_2', file, local: true }, { id: 'a.jpg_1', file, local: true }],
      addImage: file,
    });
    expect(stored).toEqual({
      values: {
        title: '1999 Nissan Silvia S15',
        price: { amount: 2500000, currency: 'AUD' },
        pub_make: 'nissan',
      },
      imageOrder: ['b.jpg_2', 'a.jpg_1'],
    });
  });

  it('gives the price back as Money', () => {
    const values = adDraftValuesFromStore({
      title: 'Silvia',
      price: { amount: 2500000, currency: 'AUD' },
    });
    expect(values.price).toBeInstanceOf(Money);
    expect(values.price.amount).toBe(2500000);
    expect(values.title).toBe('Silvia');
  });

  it('puts the photos back in the seller order, unknown ones last', () => {
    const images = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(orderAdDraftImages(images, ['c', 'a']).map(i => i.id)).toEqual(['c', 'a', 'b']);
  });

  it('drops drafts older than 7 days', () => {
    const now = Date.now();
    expect(isAdDraftExpired(now - 1000, now)).toBe(false);
    expect(isAdDraftExpired(now - AD_DRAFT_MAX_AGE_MS - 1, now)).toBe(true);
    expect(isAdDraftExpired(undefined, now)).toBe(true);
  });

  it('carries out a signed-out Submit only within the hour', () => {
    const now = Date.now();
    expect(
      isAdDraftSubmitPending({ submitRequested: true, submitRequestedAt: now - 60000 }, now)
    ).toBe(true);
    expect(
      isAdDraftSubmitPending(
        { submitRequested: true, submitRequestedAt: now - AD_DRAFT_SUBMIT_MAX_AGE_MS - 1 },
        now
      )
    ).toBe(false);
    expect(isAdDraftSubmitPending({ submitRequested: true }, now)).toBe(false);
    expect(isAdDraftSubmitPending({ submitRequested: false, submitRequestedAt: now }, now)).toBe(
      false
    );
  });

  it('rejects when the browser has no storage (the form then works without a kept ad)', async () => {
    await expect(loadAdDraft()).rejects.toThrow('IndexedDB is not available');
  });
});
