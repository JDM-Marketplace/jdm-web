jest.mock('../sharetribe', () => ({
  queryListings: jest.fn(),
  updateListingMetadata: jest.fn(() => Promise.resolve()),
  closeListing: jest.fn(() => Promise.resolve()),
  isConfigured: () => true,
}));

const sharetribe = require('../sharetribe');
const { planListingExpiry, runListingExpiry } = require('./expiry');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-01T00:00:00Z');
const daysAgo = n => new Date(NOW - n * DAY).toISOString();
const inDays = n => new Date(NOW + n * DAY).toISOString();

const listing = (state, createdAt, metadata = {}, uuid = 'l1') => ({
  id: { uuid },
  attributes: { state, createdAt, metadata },
});

describe('planListingExpiry', () => {
  it('gives a new listing 120 days from when it is first seen live', () => {
    expect(planListingExpiry(listing('published', daysAgo(3)), NOW)).toEqual({
      type: 'metadata',
      metadata: { expiresAt: inDays(120) },
    });
  });

  it('counts an older listing from its creation date', () => {
    expect(planListingExpiry(listing('published', daysAgo(30)), NOW).metadata).toEqual({
      expiresAt: inDays(90),
    });
  });

  it('gives listings already past 120 days a 7 day grace period', () => {
    expect(planListingExpiry(listing('published', daysAgo(300)), NOW).metadata).toEqual({
      expiresAt: inDays(7),
    });
  });

  it('leaves a listing alone before its expiry date', () => {
    expect(
      planListingExpiry(listing('published', daysAgo(30), { expiresAt: inDays(5) }), NOW)
    ).toBe(null);
  });

  it('closes a listing past its expiry date', () => {
    expect(
      planListingExpiry(listing('published', daysAgo(130), { expiresAt: daysAgo(1) }), NOW)
    ).toEqual({ type: 'close', metadata: { expiredAt: inDays(0), closedAt: inDays(0) } });
  });

  it('notes when a listing is closed (sold, by hand or expired), once', () => {
    expect(planListingExpiry(listing('closed', daysAgo(10)), NOW)).toEqual({
      type: 'metadata',
      metadata: { closedAt: inDays(0) },
    });
    expect(planListingExpiry(listing('closed', daysAgo(10), { closedAt: daysAgo(2) }), NOW)).toBe(
      null
    );
  });

  it('gives a listing opened again after its time was up another 120 days', () => {
    const reopened = listing('published', daysAgo(200), {
      expiresAt: daysAgo(10),
      expiredAt: daysAgo(10),
      closedAt: daysAgo(10),
    });
    expect(planListingExpiry(reopened, NOW)).toEqual({
      type: 'metadata',
      metadata: { closedAt: null, expiredAt: null, expiresAt: inDays(120) },
    });
  });

  it('keeps the date of a listing opened again before its time was up', () => {
    const reopened = listing('published', daysAgo(20), {
      expiresAt: inDays(100),
      closedAt: daysAgo(3),
    });
    expect(planListingExpiry(reopened, NOW).metadata).toEqual({ closedAt: null, expiredAt: null });
  });

  it('ignores drafts and listings pending approval', () => {
    expect(planListingExpiry(listing('draft', daysAgo(1)), NOW)).toBe(null);
    expect(planListingExpiry(listing('pendingApproval', daysAgo(1)), NOW)).toBe(null);
  });
});

describe('runListingExpiry', () => {
  beforeEach(() => jest.clearAllMocks());

  it('goes through every page, records the expiry and closes expired listings', async () => {
    sharetribe.queryListings
      .mockResolvedValueOnce({
        listings: [listing('published', daysAgo(130), { expiresAt: daysAgo(1) }, 'old')],
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        listings: [
          listing('published', daysAgo(2), {}, 'new'),
          listing('closed', daysAgo(5), {}, 'sold'),
        ],
        totalPages: 2,
      });

    const summary = await runListingExpiry({ now: NOW });

    expect(sharetribe.queryListings).toHaveBeenCalledTimes(2);
    expect(sharetribe.queryListings).toHaveBeenCalledWith({
      states: ['published', 'closed'],
      page: 2,
    });
    expect(sharetribe.updateListingMetadata).toHaveBeenCalledWith(
      { uuid: 'old' },
      { expiredAt: inDays(0), closedAt: inDays(0) }
    );
    expect(sharetribe.closeListing).toHaveBeenCalledWith({ uuid: 'old' });
    expect(summary).toEqual({ checked: 3, updated: 2, closed: 1, failed: 0 });
  });

  it('changes nothing in a dry run', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    sharetribe.queryListings.mockResolvedValue({
      listings: [listing('published', daysAgo(130), { expiresAt: daysAgo(1) })],
      totalPages: 1,
    });

    await runListingExpiry({ now: NOW, dryRun: true });

    expect(sharetribe.updateListingMetadata).not.toHaveBeenCalled();
    expect(sharetribe.closeListing).not.toHaveBeenCalled();
    console.log.mockRestore();
  });

  it('keeps going when one listing fails', async () => {
    sharetribe.queryListings.mockResolvedValue({
      listings: [
        listing('published', daysAgo(2), {}, 'a'),
        listing('published', daysAgo(2), {}, 'b'),
      ],
      totalPages: 1,
    });
    sharetribe.updateListingMetadata.mockRejectedValueOnce(new Error('rate limited'));

    const summary = await runListingExpiry({ now: NOW });
    expect(summary).toEqual({ checked: 2, updated: 1, closed: 0, failed: 1 });
  });
});
