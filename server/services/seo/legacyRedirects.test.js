const { LEGACY_REDIRECTS, legacyRedirectUrl } = require('./legacyRedirects');

describe('legacyRedirectUrl', () => {
  it('redirects old pages to the new ones', () => {
    expect(legacyRedirectUrl('/sell/')).toEqual('/p/sell/');
    expect(legacyRedirectUrl('/about-us/')).toEqual('/p/about/');
    expect(legacyRedirectUrl('/all-ads/')).toEqual('/s/');
  });

  it('redirects car makes, part makes and states', () => {
    expect(legacyRedirectUrl('/category/honda/')).toEqual('/jdm-cars/honda/');
    expect(legacyRedirectUrl('/category/universal-jdm-parts/')).toEqual('/jdm-parts/universal/');
    expect(legacyRedirectUrl('/all-ads/category/mazda-jdm-parts')).toEqual('/jdm-parts/mazda/');
    expect(legacyRedirectUrl('/listing-location/nsw/')).toEqual('/nsw/');
    expect(legacyRedirectUrl('/all-ads/listing-location/tas/')).toEqual('/tas/');
  });

  it('ignores case, the trailing slash and the query string', () => {
    expect(legacyRedirectUrl('/Category/Nissan')).toEqual('/jdm-cars/nissan/');
    expect(legacyRedirectUrl('/sell?ref=old')).toEqual('/p/sell/');
  });

  it('leaves other URLs alone', () => {
    expect(legacyRedirectUrl('/blog/')).toBeNull();
    expect(legacyRedirectUrl('/p/sell/')).toBeNull();
    expect(legacyRedirectUrl('/category/ferrari/')).toBeNull();
  });

  it('only points to final URLs (with a slash, never another old URL)', () => {
    Object.values(LEGACY_REDIRECTS).forEach(target => {
      expect(target.endsWith('/')).toBe(true);
      expect(legacyRedirectUrl(target)).toBeNull();
    });
  });
});
