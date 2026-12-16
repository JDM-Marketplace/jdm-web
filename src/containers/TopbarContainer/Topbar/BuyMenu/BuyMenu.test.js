import React from 'react';
import '@testing-library/jest-dom';

import {
  getHostedConfiguration,
  renderWithProviders as render,
  testingLibrary,
} from '../../../../util/testHelpers';

import BuyMenuDesktop from './BuyMenuDesktop';
import { buyLinkHref, getBuyMenuGroups, isBuyLink } from './buyMenuGroups';

const { screen, userEvent } = testingLibrary;

const field = (key, categoryIds, enumOptions) => ({
  key,
  scope: 'public',
  schemaType: 'enum',
  enumOptions,
  listingTypeConfig: { limitToListingTypeIds: false },
  categoryConfig: { limitToCategoryIds: true, categoryIds },
  saveConfig: { label: key, isRequired: true },
  showConfig: { label: key },
  filterConfig: { indexForSearch: true, label: key },
  label: key,
});

const listingFields = [
  field(
    'make',
    ['jdm-cars'],
    [{ option: 'nissan', label: 'Nissan' }, { option: 'other', label: 'Others' }]
  ),
  field('part_make', ['jdm-parts'], [{ option: 'universal', label: 'Universal' }]),
  field('state', ['jdm-cars', 'jdm-parts'], [{ option: 'vic', label: 'Victoria' }]),
];

const categories = [
  { id: 'jdm-cars', name: 'JDM Cars', subcategories: [] },
  { id: 'jdm-parts', name: 'JDM Parts', subcategories: [] },
];

describe('isBuyLink', () => {
  it('matches the internal /s/ link (and the earlier /jdm-cars/ one)', () => {
    expect(isBuyLink({ type: 'internal', href: '/s' })).toBe(true);
    expect(isBuyLink({ type: 'internal', href: '/s/' })).toBe(true);
    expect(isBuyLink({ type: 'internal', href: '/jdm-cars/' })).toBe(true);
    expect(isBuyLink({ type: 'internal', href: '/p/sell' })).toBe(false);
    expect(isBuyLink({ type: 'external', href: '/s' })).toBe(false);
  });

  it('gives the Buy link its trailing slash', () => {
    expect(buyLinkHref({ type: 'internal', href: '/s' })).toEqual('/s/');
  });
});

describe('getBuyMenuGroups', () => {
  it('links makes, part makes and states to their SEO pages', () => {
    const groups = getBuyMenuGroups(
      { listing: { listingFields }, categoryConfiguration: { categories } },
      'By State'
    );
    expect(groups.map(g => [g.label, g.href])).toEqual([
      ['JDM Cars', '/jdm-cars/'],
      ['JDM Parts', '/jdm-parts/'],
      ['By State', null],
    ]);
    expect(groups[0].items.map(i => i.href)).toEqual([
      '/jdm-cars/nissan/',
      '/jdm-cars/other-models/',
    ]);
    expect(groups[1].items.map(i => i.href)).toEqual(['/jdm-parts/universal/']);
    expect(groups[2].items.map(i => i.href)).toEqual(['/vic/']);
  });
});

describe('BuyMenuDesktop', () => {
  const config = {
    ...getHostedConfiguration(),
    categories: { categories },
    listingFields: { listingFields },
  };

  it('links Buy to all listings', () => {
    render(<BuyMenuDesktop text="Buy" href="/s/" />, { config });
    expect(screen.getByRole('link', { name: 'Buy' })).toHaveAttribute('href', '/s/');
  });

  it('opens with the arrow button and closes with Escape', async () => {
    const user = userEvent.setup();
    render(<BuyMenuDesktop text="Buy" href="/s/" />, { config });

    const button = screen.getByRole('button', { name: 'TopbarBuyMenu.toggle' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'JDM Cars' })).toHaveAttribute('href', '/jdm-cars/');
    expect(screen.getByRole('link', { name: 'Nissan' })).toHaveAttribute(
      'href',
      '/jdm-cars/nissan/'
    );

    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});
