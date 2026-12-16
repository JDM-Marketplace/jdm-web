const { trailingSlashUrl } = require('./trailingSlash');

describe('trailingSlashUrl', () => {
  it('adds the trailing slash to page paths', () => {
    expect(trailingSlashUrl('/p/sell')).toEqual('/p/sell/');
    expect(trailingSlashUrl('/s')).toEqual('/s/');
    expect(trailingSlashUrl('/login')).toEqual('/login/');
    expect(trailingSlashUrl('/l/some-listing/123')).toEqual('/l/some-listing/123/');
    expect(trailingSlashUrl('/jdm-cars')).toEqual('/jdm-cars/');
    expect(trailingSlashUrl('/jdm-cars/honda/civic/page-2')).toEqual(
      '/jdm-cars/honda/civic/page-2/'
    );
    expect(trailingSlashUrl('/vic')).toEqual('/vic/');
  });

  it('keeps the query string', () => {
    expect(trailingSlashUrl('/jdm-cars/honda?pub_transmission=manual')).toEqual(
      '/jdm-cars/honda/?pub_transmission=manual'
    );
    expect(trailingSlashUrl('/p/sell?utm_source=x')).toEqual('/p/sell/?utm_source=x');
  });

  it('leaves URLs that already end with a slash alone', () => {
    expect(trailingSlashUrl('/')).toBeNull();
    expect(trailingSlashUrl('/p/sell/')).toBeNull();
    expect(trailingSlashUrl('/jdm-cars/honda/?page=2')).toBeNull();
  });

  it('leaves the API, files and .well-known alone', () => {
    expect(trailingSlashUrl('/api')).toBeNull();
    expect(trailingSlashUrl('/api/auth/google')).toBeNull();
    expect(trailingSlashUrl('/static/js/main.js')).toBeNull();
    expect(trailingSlashUrl('/robots.txt')).toBeNull();
    expect(trailingSlashUrl('/favicon.ico')).toBeNull();
    expect(trailingSlashUrl('/sitemap-index.xml')).toBeNull();
    expect(trailingSlashUrl('/.well-known/openid-configuration')).toBeNull();
  });

  it('never redirects to another host', () => {
    expect(trailingSlashUrl('//evil.example')).toBeNull();
    expect(trailingSlashUrl('/\\evil.example')).toBeNull();
  });
});
