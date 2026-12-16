import { createImageVariantConfig } from './sdkLoader';
import { JDM_CARD_PUBLIC_DATA_FIELDS } from './jdmFields';

/**
 * Query params for listings shown as listing cards (similar listings, favourites): the author,
 * one card-sized image and the fields the JDM card shows.
 *
 * @param {Object} config app configuration
 * @returns {Object} params for sdk.listings.query
 */
export const listingCardQueryParams = config => {
  const {
    aspectWidth = 1,
    aspectHeight = 1,
    variantPrefix = 'listing-card',
  } = config.layout.listingImage;
  const aspectRatio = aspectHeight / aspectWidth;

  return {
    include: ['author', 'images'],
    'fields.listing': [
      'title',
      'price',
      'deleted',
      'state',
      'publicData.listingType',
      'publicData.transactionProcessAlias',
      'publicData.unitType',
      'publicData.cardStyle',
      // JDM listing card: year, make, model, state, odometer / condition
      ...JDM_CARD_PUBLIC_DATA_FIELDS,
    ],
    'fields.user': ['profile.displayName', 'profile.abbreviatedName'],
    'fields.image': [
      'variants.scaled-small',
      'variants.scaled-medium',
      `variants.${variantPrefix}`,
      `variants.${variantPrefix}-2x`,
    ],
    ...createImageVariantConfig(`${variantPrefix}`, 400, aspectRatio),
    ...createImageVariantConfig(`${variantPrefix}-2x`, 800, aspectRatio),
    'limit.images': 1,
  };
};
