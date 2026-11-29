import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../../util/testHelpers';
import { breadcrumbListSchema } from '../../../util/seo';

import PageBreadcrumbs from './PageBreadcrumbs';

const { screen } = testingLibrary;

const breadcrumbs = [{ label: 'Home', path: '/' }, { label: 'About Us', path: '/p/about/' }];

describe('PageBreadcrumbs', () => {
  it('links the parent pages and marks the current one', () => {
    render(<PageBreadcrumbs breadcrumbs={breadcrumbs} contentWidth={720} />);

    expect(screen.getByRole('navigation', { name: 'JdmSeo.breadcrumbAriaLabel' })).toHaveStyle(
      '--pageBreadcrumbsWidth: 720px'
    );
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'About Us' })).not.toBeInTheDocument();
    expect(screen.getByText('About Us')).toHaveAttribute('aria-current', 'page');
  });
});

describe('breadcrumbListSchema', () => {
  it('lists the crumbs with absolute URLs', () => {
    expect(breadcrumbListSchema(breadcrumbs, 'https://example.com').itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
      { '@type': 'ListItem', position: 2, name: 'About Us', item: 'https://example.com/p/about/' },
    ]);
  });
});
