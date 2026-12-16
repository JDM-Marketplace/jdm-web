const { GONE_PATHS, isGoneUrl, respondGoneForRemovedUrls } = require('./goneUrls');
const { legacyRedirectUrl } = require('./legacyRedirects');

describe('isGoneUrl', () => {
  it('matches the removed old ads from the client sheet', () => {
    expect(GONE_PATHS.size).toEqual(135);
    expect(isGoneUrl('/ad/alphard/')).toBe(true);
    expect(isGoneUrl('/ad/nissan-370z-stock/')).toBe(true);
  });

  it('ignores case, the trailing slash and the query string', () => {
    expect(isGoneUrl('/AD/Alphard')).toBe(true);
    expect(isGoneUrl('/ad/alphard?utm_source=old')).toBe(true);
  });

  it('leaves other URLs alone', () => {
    expect(isGoneUrl('/ad/')).toBe(false);
    expect(isGoneUrl('/ad/some-other-ad/')).toBe(false);
    expect(isGoneUrl('/what-is-a-jdm-car/')).toBe(false);
    expect(isGoneUrl('/p/sell/')).toBe(false);
  });

  it('never clashes with an old URL that redirects', () => {
    GONE_PATHS.forEach(path => expect(legacyRedirectUrl(path)).toBeNull());
  });
});

describe('respondGoneForRemovedUrls', () => {
  const run = (method, url) => {
    const res = { status: jest.fn(() => res), send: jest.fn(() => res) };
    const next = jest.fn();
    respondGoneForRemovedUrls('<html>gone</html>')({ method, url }, res, next);
    return { res, next };
  };

  it('answers 410 with the page for a removed URL', () => {
    const { res, next } = run('GET', '/ad/alphard/');
    expect(res.status).toHaveBeenCalledWith(410);
    expect(res.send).toHaveBeenCalledWith('<html>gone</html>');
    expect(next).not.toHaveBeenCalled();
  });

  it('passes other URLs and non-GET requests on', () => {
    expect(run('GET', '/s/').next).toHaveBeenCalled();
    expect(run('POST', '/ad/alphard/').next).toHaveBeenCalled();
  });
});
