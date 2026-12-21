import React, { useState } from 'react';
import { useHistory } from 'react-router-dom';
import classNames from 'classnames';

import { useConfiguration } from '../../../../context/configurationContext';
import { useRouteConfiguration } from '../../../../context/routeConfigurationContext';
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { createResourceLocatorString } from '../../../../util/routes';
import {
  MAKE_FIELD_KEY,
  MODEL_FIELD_KEY,
  PART_MAKE_FIELD_KEY,
  STATE_FIELD_KEY,
  findListingField,
  modelOptionsForMake,
} from '../../../../util/jdmFields';
import {
  CARS_CATEGORY_ID,
  CATEGORY_PARAM,
  PARTS_CATEGORY_ID,
  jdmSeoLocationFromSearchParams,
  jdmSeoUrl,
} from '../../../../util/jdmSearchUrls';

import css from './HeroListingSearch.module.css';

// Price ranges in whole dollars. The search page reads them as `price=min,max`.
const PRICE_RANGES = [
  { id: 'under-10k', min: 0, max: 10000 },
  { id: '10k-20k', min: 10000, max: 20000 },
  { id: '20k-50k', min: 20000, max: 50000 },
  { id: '50k-100k', min: 50000, max: 100000 },
  { id: 'over-100k', min: 100000, max: null },
];

const SelectField = props => {
  const { id, label, value, onChange, disabled, children } = props;
  return (
    <div className={classNames(css.field, { [css.fieldDisabled]: disabled })}>
      <label htmlFor={id} className={css.label}>
        {label}
      </label>
      <select
        id={id}
        className={css.select}
        value={value}
        onChange={e => onChange(e.target.value)}
        disabled={disabled}
      >
        {children}
      </select>
    </div>
  );
};

/**
 * Make / Model / Location / Price search shown in the landing page hero, for JDM Cars (default)
 * or JDM Parts. Parts use the part makes and have no model. Search goes to the category's SEO
 * page (/jdm-cars/..., /jdm-parts/...). Options come from the listing fields in Console.
 *
 * @component
 * @returns {JSX.Element}
 */
const HeroListingSearch = () => {
  const intl = useIntl();
  const config = useConfiguration();
  const routeConfiguration = useRouteConfiguration();
  const history = useHistory();

  const [category, setCategory] = useState(CARS_CATEGORY_ID);
  const [keywords, setKeywords] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [state, setState] = useState('');
  const [priceRange, setPriceRange] = useState('');

  const isParts = category === PARTS_CATEGORY_ID;
  const makeKey = isParts ? PART_MAKE_FIELD_KEY : MAKE_FIELD_KEY;
  const listingFields = config.listing?.listingFields || [];
  const makeOptions = findListingField(listingFields, makeKey)?.enumOptions || [];
  const allModelOptions = findListingField(listingFields, MODEL_FIELD_KEY)?.enumOptions || [];
  const stateOptions = findListingField(listingFields, STATE_FIELD_KEY)?.enumOptions || [];
  const modelOptions = isParts ? [] : modelOptionsForMake(allModelOptions, make);
  // Radio labels are the category names from Console (JDM Cars, JDM Parts)
  const categories = config.categoryConfiguration?.categories || [];
  const categoryName = id => categories.find(c => c.id === id)?.name || id;

  const handleCategoryChange = id => {
    setCategory(id);
    // Car makes and part makes are different lists, and parts have no model
    setMake('');
    setModel('');
  };

  const handleSubmit = e => {
    e.preventDefault();
    const range = PRICE_RANGES.find(r => r.id === priceRange);
    // "Over $100,000" has no upper limit: use the price filter's max from Console.
    const priceFilterMax =
      config.search?.defaultFilters?.find(f => f.schemaType === 'price')?.max || 1000000;
    const trimmedKeywords = keywords.trim();
    const searchParams = {
      ...(trimmedKeywords ? { keywords: trimmedKeywords } : {}),
      [CATEGORY_PARAM]: category,
      ...(make ? { [`pub_${makeKey}`]: make } : {}),
      ...(model && !isParts ? { [`pub_${MODEL_FIELD_KEY}`]: model } : {}),
      ...(state ? { [`pub_${STATE_FIELD_KEY}`]: state } : {}),
      ...(range ? { price: `${range.min},${range.max ?? priceFilterMax}` } : {}),
    };
    // SEO page (/jdm-cars/nissan/silvia/, /jdm-parts/universal/vic/), otherwise /s.
    // SEO pages have no keyword search, so a quick search always goes to /s.
    const seoLocation = trimmedKeywords
      ? null
      : jdmSeoLocationFromSearchParams(searchParams, listingFields);
    history.push(
      seoLocation
        ? jdmSeoUrl(seoLocation)
        : createResourceLocatorString('SearchPage', routeConfiguration, {}, searchParams)
    );
  };

  const formatPrice = value =>
    intl.formatNumber(value, {
      style: 'currency',
      currency: config.currency || 'AUD',
      maximumFractionDigits: 0,
    });
  const priceRangeLabel = range =>
    range.max == null
      ? intl.formatMessage({ id: 'HeroListingSearch.priceOver' }, { min: formatPrice(range.min) })
      : range.min === 0
      ? intl.formatMessage({ id: 'HeroListingSearch.priceUnder' }, { max: formatPrice(range.max) })
      : intl.formatMessage(
          { id: 'HeroListingSearch.priceBetween' },
          { min: formatPrice(range.min), max: formatPrice(range.max) }
        );

  return (
    <form
      className={css.root}
      onSubmit={handleSubmit}
      role="search"
      aria-label={intl.formatMessage({ id: 'HeroListingSearch.ariaLabel' })}
    >
      {/* Quick search: keywords over the Make row, sent with the same Search JDM button */}
      <div className={classNames(css.field, css.keywordsField)}>
        <label htmlFor="hero-search-keywords" className={css.label}>
          {intl.formatMessage({ id: 'HeroListingSearch.keywordsLabel' })}
        </label>
        <div className={css.keywordsInputWrapper}>
          <svg
            className={css.keywordsIcon}
            viewBox="0 0 24 24"
            width="18"
            height="18"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path
              d="M20 20l-4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <input
            id="hero-search-keywords"
            type="search"
            name="keywords"
            className={css.keywordsInput}
            value={keywords}
            onChange={e => setKeywords(e.target.value)}
            placeholder={intl.formatMessage({ id: 'HeroListingSearch.keywordsPlaceholder' })}
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
      </div>

      <SelectField
        id="hero-search-make"
        label={intl.formatMessage({ id: 'HeroListingSearch.makeLabel' })}
        value={make}
        onChange={value => {
          setMake(value);
          // Models belong to one make
          if (model && !model.startsWith(`${value}-`)) {
            setModel('');
          }
        }}
      >
        <option value="">{intl.formatMessage({ id: 'HeroListingSearch.allMakes' })}</option>
        {makeOptions.map(o => (
          <option key={o.option} value={o.option}>
            {o.label}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="hero-search-model"
        label={intl.formatMessage({ id: 'HeroListingSearch.modelLabel' })}
        value={model}
        onChange={setModel}
        disabled={isParts || !make}
      >
        <option value="">
          {intl.formatMessage({
            id: isParts
              ? 'HeroListingSearch.modelNotForParts'
              : make
              ? 'HeroListingSearch.allModels'
              : 'HeroListingSearch.selectMakeFirst',
          })}
        </option>
        {modelOptions.map(o => (
          <option key={o.option} value={o.option}>
            {o.label}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="hero-search-state"
        label={intl.formatMessage({ id: 'HeroListingSearch.locationLabel' })}
        value={state}
        onChange={setState}
      >
        <option value="">{intl.formatMessage({ id: 'HeroListingSearch.allStates' })}</option>
        {stateOptions.map(o => (
          <option key={o.option} value={o.option}>
            {o.label}
          </option>
        ))}
      </SelectField>

      <SelectField
        id="hero-search-price"
        label={intl.formatMessage({ id: 'HeroListingSearch.priceLabel' })}
        value={priceRange}
        onChange={setPriceRange}
      >
        <option value="">{intl.formatMessage({ id: 'HeroListingSearch.anyPrice' })}</option>
        {PRICE_RANGES.map(range => (
          <option key={range.id} value={range.id}>
            {priceRangeLabel(range)}
          </option>
        ))}
      </SelectField>

      <button type="submit" className={css.submit}>
        <FormattedMessage id="HeroListingSearch.submit" />
      </button>

      {/* Miro: JDM Cars / JDM Parts under the fields, cars by default */}
      <fieldset className={css.types}>
        <legend className={css.visuallyHidden}>
          {intl.formatMessage({ id: 'HeroListingSearch.typeLabel' })}
        </legend>
        {[CARS_CATEGORY_ID, PARTS_CATEGORY_ID].map(id => (
          <label key={id} className={css.typeOption}>
            <input
              type="radio"
              name="hero-search-type"
              value={id}
              checked={category === id}
              onChange={() => handleCategoryChange(id)}
              className={css.typeRadio}
            />
            {categoryName(id)}
          </label>
        ))}
      </fieldset>
    </form>
  );
};

export default HeroListingSearch;
