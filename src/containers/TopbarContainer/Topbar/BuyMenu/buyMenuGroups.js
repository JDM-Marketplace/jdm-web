import {
  MAKE_FIELD_KEY,
  PART_MAKE_FIELD_KEY,
  STATE_FIELD_KEY,
  findListingField,
} from '../../../../util/jdmFields';
import {
  CARS_CATEGORY_ID,
  CATEGORY_PARAM,
  PARTS_CATEGORY_ID,
  STATE_SEGMENTS,
  jdmSeoLocationFromSearchParams,
  jdmSeoUrl,
} from '../../../../util/jdmSearchUrls';

// Miro URL pathing: Buy goes to all listings (/s/). /jdm-cars/ was its earlier target.
const BUY_LINK_PATHS = ['/s/', '/jdm-cars/'];

const linkPath = linkConfig => {
  const href = `${linkConfig?.href || ''}`.split(/[?#]/)[0];
  return href.endsWith('/') ? href : `${href}/`;
};

/**
 * The "Buy" link of the top bar (Console > Content > Top bar) points to /s/. The top bar shows it
 * as the Buy link with its dropdown (client feedback, Miro "Drop Down Menu for Buy").
 *
 * @param {Object} linkConfig top bar custom link
 * @returns {boolean}
 */
export const isBuyLink = linkConfig =>
  linkConfig?.type === 'internal' && BUY_LINK_PATHS.includes(linkPath(linkConfig));

/**
 * Where the Buy link goes, with its trailing slash (/s/).
 *
 * @param {Object} linkConfig top bar custom link
 * @returns {string}
 */
export const buyLinkHref = linkConfig => linkPath(linkConfig);

const seoPath = (searchParams, listingFields) => {
  const location = jdmSeoLocationFromSearchParams(searchParams, listingFields);
  return location ? jdmSeoUrl(location) : null;
};

/**
 * The groups of the Buy menu: JDM Cars by make, JDM Parts by part make and the states, each item
 * linking to its SEO search page. Options come from the listing fields in Console.
 *
 * @param {Object} config app configuration
 * @param {string} byStateLabel label of the states group
 * @returns {Array<{ id: string, label: string, href: string|null, items: Array<{ id: string, label: string, href: string }> }>}
 */
export const getBuyMenuGroups = (config, byStateLabel) => {
  const listingFields = config?.listing?.listingFields || [];
  const categories = config?.categoryConfiguration?.categories || [];
  const categoryName = id => categories.find(c => c.id === id)?.name || id;
  const options = key => findListingField(listingFields, key)?.enumOptions || [];

  const items = (key, paramsFor) =>
    options(key)
      .map(o => ({ id: `${o.option}`, label: o.label, href: seoPath(paramsFor(o), listingFields) }))
      .filter(item => !!item.href);

  return [
    {
      id: CARS_CATEGORY_ID,
      label: categoryName(CARS_CATEGORY_ID),
      href: `/${CARS_CATEGORY_ID}/`,
      items: items(MAKE_FIELD_KEY, o => ({
        [CATEGORY_PARAM]: CARS_CATEGORY_ID,
        [`pub_${MAKE_FIELD_KEY}`]: o.option,
      })),
    },
    {
      id: PARTS_CATEGORY_ID,
      label: categoryName(PARTS_CATEGORY_ID),
      href: `/${PARTS_CATEGORY_ID}/`,
      items: items(PART_MAKE_FIELD_KEY, o => ({
        [CATEGORY_PARAM]: PARTS_CATEGORY_ID,
        [`pub_${PART_MAKE_FIELD_KEY}`]: o.option,
      })),
    },
    {
      // Cars and parts in one state: /vic/
      id: 'states',
      label: byStateLabel,
      href: null,
      items: items(STATE_FIELD_KEY, o => ({ [`pub_${STATE_FIELD_KEY}`]: o.option })).filter(item =>
        STATE_SEGMENTS.includes(item.id)
      ),
    },
  ].filter(group => group.items.length > 0);
};
