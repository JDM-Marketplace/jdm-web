import routeConfiguration from '../routing/routeConfiguration';
import {
  createResourceLocatorString,
  findRouteByRouteName,
  canonicalRoutePath,
  replaceParamsInHref,
  matchPathname,
  pathByRouteName,
  authReturnLinkState,
} from './routes';

const layoutConfig = {
  searchPage: { variantType: 'map' },
  listingPage: { variantType: 'carousel' },
};

describe('util/routes.js', () => {
  const routes = routeConfiguration(layoutConfig);

  describe('createResourceLocatorString', () => {
    it('should return meaningful strings if parameters are not needed', () => {
      // default links without params in path or search query
      expect(createResourceLocatorString('SearchPage', routes, undefined, undefined)).toEqual(
        '/s/'
      );
      expect(createResourceLocatorString('SearchPage', routes, {}, {})).toEqual('/s/');
    });

    it('should return meaningful strings with path parameters', () => {
      expect(
        createResourceLocatorString('ListingPage', routes, { id: '1234', slug: 'nice-listing' }, {})
      ).toEqual('/l/nice-listing/1234/');
      expect(() => createResourceLocatorString('ListingPage', routes, {}, {})).toThrow(
        TypeError('Missing parameters: slug, id')
      );
      expect(() => createResourceLocatorString('ListingPage', routes, { id: '1234' }, {})).toThrow(
        TypeError('Missing parameters: slug')
      );
      expect(() =>
        createResourceLocatorString('ListingPage', routes, { slug: 'nice-listing' }, {})
      ).toThrow(TypeError('Missing parameters: id'));
    });

    it('should return meaningful strings with search parameters', () => {
      expect(createResourceLocatorString('SearchPage', routes, {}, { page: 2 })).toEqual(
        '/s/?page=2'
      );
      expect(
        createResourceLocatorString('SearchPage', routes, {}, { address: 'Helsinki', page: 2 })
      ).toEqual('/s/?address=Helsinki&page=2');
    });

    it('should return meaningful strings with path and search parameters', () => {
      expect(
        createResourceLocatorString(
          'ListingPage',
          routes,
          { id: '1234', slug: 'nice-listing' },
          { extrainfo: true }
        )
      ).toEqual('/l/nice-listing/1234/?extrainfo=true');
    });
  });

  describe('findRouteByRouteName', () => {
    it('should return CheckoutPage route', () => {
      const foundRoute = findRouteByRouteName('CheckoutPage', routes);
      expect(foundRoute.name).toEqual('CheckoutPage');
      expect(typeof foundRoute.setInitialValues).toEqual('function');
    });

    it('should throw exception for non-existing route (BlaaBlaaPage)', () => {
      expect(() => findRouteByRouteName('BlaaBlaaPage', routes)).toThrow(
        'Component "BlaaBlaaPage" was not found.'
      );
    });
  });

  describe('canonicalRoutePath', () => {
    it('handles non-listing route', () => {
      const location = {
        pathname: '/s',
        search: '?some=value',
        hash: '#and-some-hash',
      };
      expect(canonicalRoutePath(routes, location)).toEqual('/s/?some=value#and-some-hash');
    });
    it('drops the query string of LandingPage', () => {
      const location = { pathname: '/', search: '?some=value', hash: '#and-some-hash' };
      expect(canonicalRoutePath(routes, location)).toEqual('/');
    });
    it('keeps the trailing slash of JDM SEO search page paths', () => {
      const location = { pathname: '/jdm-cars/nissan/', search: '', hash: '' };
      const [{ route, params }] = matchPathname(location.pathname, routes);
      expect(pathByRouteName(route.name, routes, params)).toEqual('/jdm-cars/nissan/');
    });
    it('canonicalises filtered JDM SEO search pages to the page without filters', () => {
      const filtered = { pathname: '/jdm-cars/honda/civic/', search: '?pub_x=1', hash: '' };
      expect(canonicalRoutePath(routes, filtered)).toEqual('/jdm-cars/honda/civic/');
      const paged = { pathname: '/vic/page-2/', search: '', hash: '' };
      expect(canonicalRoutePath(routes, paged)).toEqual('/vic/page-2/');
    });
    it('handles ListingPage', () => {
      const location = {
        pathname: '/l/some-slug-here/00000000-0000-0000-0000-000000000000',
        search: '',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual(
        '/l/some-slug-here/00000000-0000-0000-0000-000000000000/'
      );
    });
    it('handles ListingPage book', () => {
      const location = {
        pathname: '/l/some-slug-here/00000000-0000-0000-0000-000000000000/',
        search: '?book=true',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual(
        '/l/some-slug-here/00000000-0000-0000-0000-000000000000/?book=true'
      );
    });
    it('handles ListingBasePage', () => {
      const location = {
        pathname: '/l',
        search: '',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual('/l/');
    });
    it('handles CheckoutPage', () => {
      const location = {
        pathname: '/l/some-slug-here/00000000-0000-0000-0000-000000000000/checkout',
        search: '',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual(
        '/l/some-slug-here/00000000-0000-0000-0000-000000000000/checkout/'
      );
    });
    it('handles NewListingPage', () => {
      const location = {
        pathname: '/l/create-an-ad',
        search: '',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual('/l/create-an-ad/');
    });
    it('handles ListingPageCanonical', () => {
      const location = {
        pathname: '/l/00000000-0000-0000-0000-000000000000',
        search: '',
        hash: '',
      };
      expect(canonicalRoutePath(routes, location)).toEqual(
        '/l/00000000-0000-0000-0000-000000000000/'
      );
    });
    it('adds the trailing slash to page paths', () => {
      expect(canonicalRoutePath(routes, { pathname: '/p/sell', search: '', hash: '' })).toEqual(
        '/p/sell/'
      );
      expect(canonicalRoutePath(routes, { pathname: '/p/sell/', search: '', hash: '' })).toEqual(
        '/p/sell/'
      );
    });
  });
  describe('replaceUserParamsInHref', () => {
    it('should correctly replace {userId} and {userEmail} in the href', () => {
      const userId = '00000000-aaaa-bbbb-cccc-ffffffffffff';
      const userEmail = 'user@example.com';

      // Path with {userId} and {userEmail}
      const href1 = 'https://buy.example.com/{userId}?prefilled_email={userEmail}';
      const result1 = replaceParamsInHref(href1, { userId, userEmail });
      expect(result1).toEqual(
        'https://buy.example.com/00000000-aaaa-bbbb-cccc-ffffffffffff?prefilled_email=user%40example.com'
      );
    });

    it('should correctly replace {listingId} and {userEmail} in the href', () => {
      const userEmail = 'user@example.com';
      const listingId = '11111111-bbbb-cccc-dddd-eeeeeeeeeeee';

      // Path with {listingId} and {userEmail}
      const href2 =
        'https://buy.example.com/path?client_reference_id={listingId}&prefilled_email={userEmail}';
      const result2 = replaceParamsInHref(href2, { listingId, userEmail });
      expect(result2).toEqual(
        'https://buy.example.com/path?client_reference_id=11111111-bbbb-cccc-dddd-eeeeeeeeeeee&prefilled_email=user%40example.com'
      );
    });

    it('should correctly replace multiple {userId} variables in the href', () => {
      const userId = '00000000-aaaa-bbbb-cccc-ffffffffffff';
      const userEmail = 'user@example.com';

      // Path with multiple {userId} variables
      const href3 =
        'https://buy.example.com/path?client_reference_id={userId}&prefilled_email={userEmail}&prefilled_userId={userId}';
      const result3 = replaceParamsInHref(href3, { userId, userEmail });
      expect(result3).toEqual(
        'https://buy.example.com/path?client_reference_id=00000000-aaaa-bbbb-cccc-ffffffffffff&prefilled_email=user%40example.com&prefilled_userId=00000000-aaaa-bbbb-cccc-ffffffffffff'
      );
    });
  });
});

describe('authReturnLinkState', () => {
  it('returns to the current page, with its query and hash', () => {
    expect(
      authReturnLinkState({ pathname: '/l/s15/abc/', search: '?x=1', hash: '#specs' })
    ).toEqual({ state: { from: '/l/s15/abc/?x=1#specs' } });
    expect(authReturnLinkState({ pathname: '/jdm-cars/nissan/', search: '', hash: '' })).toEqual({
      state: { from: '/jdm-cars/nissan/' },
    });
  });

  it('leaves out the open phone menu or search', () => {
    expect(
      authReturnLinkState({ pathname: '/jdm-cars/', search: '?mobilemenu=open', hash: '' })
    ).toEqual({ state: { from: '/jdm-cars/' } });
    expect(
      authReturnLinkState({ pathname: '/s/', search: '?page=2&mobilesearch=open', hash: '' })
    ).toEqual({ state: { from: '/s/?page=2' } });
  });

  it('adds nothing on the home page or the auth pages', () => {
    ['/', '/login/', '/signup/', '/signup/buyer/', '/confirm/', '/reset-password/'].forEach(
      pathname => expect(authReturnLinkState({ pathname })).toEqual({})
    );
    expect(authReturnLinkState(undefined)).toEqual({});
  });
});
