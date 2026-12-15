/**
 * @jest-environment node
 */

import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { getHostedConfiguration } from './util/testHelpers';
import { ServerApp } from './app';
import configureStore from './store';

const render = (url, context) => {
  const store = configureStore({});

  const helmetContext = {};

  const body = ReactDOMServer.renderToString(
    <ServerApp
      url={url}
      context={context}
      helmetContext={helmetContext}
      store={store}
      hostedConfig={getHostedConfiguration()}
    />
  );

  const { helmet: head } = helmetContext;
  return { head, body };
};

describe('Application - node environment', () => {
  it('renders in the server without crashing', () => {
    render('/', {});
  });

  it('renders the styleguide without crashing', () => {
    render('/styleguide/', {});
  });

  it('server renders redirects for pages that require authentication', () => {
    const loginPath = '/login/';
    const signupPath = '/signup/';
    const urlRedirects = {
      // JDM: the new ad form is open to signed-out sellers (client feedback V1 #11); the ad page
      // itself sends them to log in on other ad pages (draft, edit)
      '/l/listing-title-slug/1234/checkout/': signupPath,
      '/profile-settings/': loginPath,
      '/inbox/': loginPath,
      '/inbox/orders/': loginPath,
      '/inbox/sales/': loginPath,
      '/order/1234/': loginPath,
      '/sale/1234/': loginPath,
      '/listings/': loginPath,
      '/account/': loginPath,
      '/account/contact-details/': loginPath,
      '/account/change-password/': loginPath,
      '/account/payments/': loginPath,
      '/verify-email/': loginPath,
    };
    Object.entries(urlRedirects).forEach(([url, redirectPath]) => {
      const context = {};
      render(url, context);
      expect(context.url).toEqual(redirectPath);
    });
  });

  it('opens the new ad form to signed-out sellers (client feedback V1 #11)', () => {
    const formContext = {};
    render('/l/create-an-ad/', formContext);
    expect(formContext.url).toBeUndefined();
  });

  it('sends old new-ad URLs to /l/create-an-ad/', () => {
    const oldUrls = ['/l/new/', '/l/draft/00000000-0000-0000-0000-000000000000/new/details/'];
    oldUrls.forEach(url => {
      const context = {};
      render(url, context);
      expect(context.url).toEqual('/l/create-an-ad/');
    });
  });

  it('redirects to correct URLs', () => {
    const urlRedirects = { '/l/': '/', '/u/': '/' };
    Object.entries(urlRedirects).forEach(([url, redirectPath]) => {
      const context = {};
      render(url, context);
      expect(context.url).toEqual(redirectPath);
    });
  });
});
