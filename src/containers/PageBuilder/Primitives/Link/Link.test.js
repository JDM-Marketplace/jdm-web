import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render } from '../../../../util/testHelpers';

import { Link } from './Link';

const authState = isAuthenticated => ({ auth: { isAuthenticated } });

describe('PageBuilder Link', () => {
  it('links to the login page for signed-out visitors', () => {
    const { getByRole } = render(<Link href="/login/">signing into</Link>, {
      initialState: authState(false),
    });
    expect(getByRole('link', { name: 'signing into' })).toHaveAttribute('href', '/login/');
  });

  it('sends signed-in visitors from a login or signup link to the ad form', () => {
    const { getByRole } = render(
      <>
        <Link href="/login/">signing into</Link>
        <Link href="/signup/">Create an account</Link>
      </>,
      { initialState: authState(true) }
    );
    expect(getByRole('link', { name: 'signing into' })).toHaveAttribute('href', '/l/create-an-ad/');
    expect(getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/l/create-an-ad/'
    );
  });

  it('keeps other in-app links as they are', () => {
    const { getByRole } = render(<Link href="/p/contact/">here</Link>, {
      initialState: authState(true),
    });
    expect(getByRole('link', { name: 'here' })).toHaveAttribute('href', '/p/contact/');
  });
});
