import React from 'react';
import '@testing-library/jest-dom';

import {
  getHostedConfiguration,
  renderWithProviders as render,
  testingLibrary,
} from '../../../../util/testHelpers';

import HeroListingSearch from './HeroListingSearch';

const { screen, userEvent } = testingLibrary;

const mockPush = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useHistory: () => ({ push: mockPush }),
}));

const field = (key, label, categoryIds, enumOptions) => ({
  key,
  scope: 'public',
  schemaType: 'enum',
  enumOptions,
  listingTypeConfig: { limitToListingTypeIds: false },
  categoryConfig: { limitToCategoryIds: true, categoryIds },
  saveConfig: { label, isRequired: true },
  showConfig: { label },
  filterConfig: { indexForSearch: true, label },
  label,
});

const config = {
  ...getHostedConfiguration(),
  categories: {
    categories: [
      { id: 'jdm-cars', name: 'JDM Cars', subcategories: [] },
      { id: 'jdm-parts', name: 'JDM Parts', subcategories: [] },
    ],
  },
  listingFields: {
    listingFields: [
      field('make', 'Make', ['jdm-cars'], [{ option: 'nissan', label: 'Nissan' }]),
      field('part_make', 'Make', ['jdm-parts'], [{ option: 'universal', label: 'Universal' }]),
      field('model', 'Model', ['jdm-cars'], [{ option: 'nissan-silvia', label: 'Silvia' }]),
      field('state', 'State', ['jdm-cars', 'jdm-parts'], [{ option: 'vic', label: 'Victoria' }]),
    ],
  },
};

describe('HeroListingSearch', () => {
  beforeEach(() => mockPush.mockClear());

  it('searches JDM Cars by default', async () => {
    const user = userEvent.setup();
    render(<HeroListingSearch />, { config });

    expect(screen.getByRole('radio', { name: 'JDM Cars' })).toBeChecked();
    await user.selectOptions(screen.getByLabelText('HeroListingSearch.makeLabel'), 'nissan');
    await user.selectOptions(
      screen.getByLabelText('HeroListingSearch.modelLabel'),
      'nissan-silvia'
    );
    await user.click(screen.getByRole('button', { name: 'HeroListingSearch.submit' }));

    expect(mockPush).toHaveBeenCalledWith('/jdm-cars/nissan/silvia/');
  });

  it('uses the part makes and no model for JDM Parts', async () => {
    const user = userEvent.setup();
    render(<HeroListingSearch />, { config });

    await user.click(screen.getByRole('radio', { name: 'JDM Parts' }));

    expect(screen.getByLabelText('HeroListingSearch.modelLabel')).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('HeroListingSearch.makeLabel'), 'universal');
    await user.selectOptions(screen.getByLabelText('HeroListingSearch.locationLabel'), 'vic');
    await user.click(screen.getByRole('button', { name: 'HeroListingSearch.submit' }));

    expect(mockPush).toHaveBeenCalledWith('/jdm-parts/universal/vic/');
  });

  it('sends a quick search to the search page with the other filters', async () => {
    const user = userEvent.setup();
    render(<HeroListingSearch />, { config });

    await user.type(screen.getByLabelText('HeroListingSearch.keywordsLabel'), '  RB25 turbo ');
    await user.selectOptions(screen.getByLabelText('HeroListingSearch.makeLabel'), 'nissan');
    await user.click(screen.getByRole('button', { name: 'HeroListingSearch.submit' }));

    const url = mockPush.mock.calls[0][0];
    expect(url.startsWith('/s')).toBe(true);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('keywords')).toBe('RB25 turbo');
    expect(params.get('pub_make')).toBe('nissan');
    expect(params.get('pub_categoryLevel1')).toBe('jdm-cars');
  });
});
