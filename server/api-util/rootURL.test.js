const loadRootURL = env => {
  jest.resetModules();
  Object.assign(process.env, env);
  return require('./rootURL').getRootURL;
};

describe('getRootURL', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('keeps https from an https root URL even without REACT_APP_SHARETRIBE_USING_SSL', () => {
    const getRootURL = loadRootURL({
      REACT_APP_MARKETPLACE_ROOT_URL: 'https://jdm.example.com',
      REACT_APP_SHARETRIBE_USING_SSL: '',
    });
    expect(getRootURL()).toBe('https://jdm.example.com');
  });

  it('keeps http for an http root URL', () => {
    const getRootURL = loadRootURL({
      REACT_APP_MARKETPLACE_ROOT_URL: 'http://localhost:3000',
      REACT_APP_SHARETRIBE_USING_SSL: '',
    });
    expect(getRootURL()).toBe('http://localhost:3000');
  });
});
