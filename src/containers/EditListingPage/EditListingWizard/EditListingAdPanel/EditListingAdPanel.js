import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';

// Import util modules
import { FormattedMessage } from '../../../../util/reactIntl';
import { LISTING_STATE_DRAFT } from '../../../../util/types';
import { LISTING_PAGE_PARAM_TYPE_NEW } from '../../../../util/urlHelpers';
import { pickCategoryFields } from '../../../../util/fieldHelpers';
import { clearUnusedOtherFields } from '../../../../util/jdmFields';
import { pathByRouteName } from '../../../../util/routes';
import {
  clearAdDraft,
  loadAdDraft,
  saveAdDraftValues,
  setAdDraftSubmitRequested,
} from '../../../../util/adDraftStore';
import {
  displayDescription,
  displayPrice,
  getListingImageMaxCount,
  requireListingImage,
} from '../../../../util/configHelpers';

// Import shared components
import { H1, InlineTextButton, ListingLink, NamedLink } from '../../../../components';

// Import modules from this directory
import {
  getTransactionInfo,
  hasSetListingType,
  initialValuesForListingFields,
  pickListingFieldsData,
  setNoAvailabilityForUnbookableListings,
} from '../EditListingDetailsPanel/EditListingDetailsPanel';
import ErrorMessage from '../EditListingDetailsPanel/ErrorMessage';
import EditListingAdForm from './EditListingAdForm';
import css from './EditListingAdPanel.module.css';

const getInitialValues = params => {
  const {
    listing,
    images,
    locationSearch,
    existingListingTypeInfo,
    listingTypes,
    listingFields,
    listingCategories,
    categoryKey,
  } = params;
  const { description, title, price, publicData, privateData } = listing?.attributes || {};
  const preselectedListingType = locationSearch?.listingType;
  const listingType = publicData?.listingType || preselectedListingType;

  const savedCategories = pickCategoryFields(publicData || {}, categoryKey, 1, listingCategories);
  // New ads start with the first ad type selected (JDM Cars), like in the design.
  const hasSavedCategory = Object.keys(savedCategories).length > 0;
  const nestedCategories =
    hasSavedCategory || listingCategories.length === 0
      ? savedCategories
      : { [`${categoryKey}1`]: listingCategories[0].id };

  return {
    title,
    description,
    price,
    images,
    ...nestedCategories,
    ...getTransactionInfo({ listingTypes, existingListingTypeInfo, preselectedListingType }),
    ...initialValuesForListingFields(
      publicData,
      'public',
      listingType,
      nestedCategories,
      listingFields
    ),
    ...initialValuesForListingFields(
      privateData,
      'private',
      listingType,
      nestedCategories,
      listingFields
    ),
  };
};

// How long typing pauses before a signed-out seller's ad is saved in the browser
const AD_DRAFT_SAVE_DELAY_MS = 500;

const isKeptLocally = image => !!image?.local && !image?.imageId;

/**
 * JDM (client feedback V1 #11): a new ad that a signed-out seller started is kept in the browser.
 * This loads it once for the new ad form, puts its photos back into the page state and tells
 * whether the seller already pressed Submit (so it's sent as soon as they're signed in).
 *
 * @param {Object} params
 * @param {boolean} params.isNewAd
 * @param {boolean} params.isGuest
 * @param {Function} params.onRestoreLocalImages
 * @returns {{ status: string, values: Object|null, submitRequested: boolean, startOver: Function }}
 */
const useKeptAdDraft = ({ isNewAd, isGuest, onRestoreLocalImages }) => {
  const [draft, setDraft] = useState({
    status: isNewAd ? 'loading' : 'none',
    values: null,
    imageIds: [],
    submitRequested: false,
  });

  useEffect(() => {
    if (!isNewAd) {
      return;
    }
    let cancelled = false;
    loadAdDraft()
      .then(kept => {
        if (cancelled) {
          return;
        }
        if (!kept) {
          setDraft(d => ({ ...d, status: 'none' }));
          return;
        }
        if (onRestoreLocalImages && kept.images.length > 0) {
          onRestoreLocalImages(kept.images);
        }
        const submitRequested = kept.submitRequested && !isGuest;
        setDraft({
          status: 'restored',
          values: kept.values,
          imageIds: kept.images.map(image => image.id),
          submitRequested,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setDraft(d => ({ ...d, status: 'none' }));
        }
      });
    return () => {
      cancelled = true;
    };
    // Loaded once when the form opens
  }, []);

  return draft;
};

/**
 * Single-page panel for creating and editing an ad. It replaces the template's separate
 * Details, Location, Pricing and Photos tabs with one form and one submit.
 *
 * @component
 * @param {Object} props
 * @returns {JSX.Element}
 */
const EditListingAdPanel = props => {
  const {
    rootClassName,
    params: pathParams,
    locationSearch,
    listing,
    images,
    disabled,
    ready,
    onSubmit,
    onListingTypeChange,
    onImageUpload,
    onRemoveImage,
    panelUpdated,
    updateInProgress,
    errors,
    config,
    listingImageConfig,
    updatePageTitle: UpdatePageTitle,
    intl,
    isGuest = false,
    adDraftStorageFailed = false,
    onRestoreLocalImages,
    routeConfiguration,
    history,
  } = props;

  const isNewAd = pathParams?.type === LISTING_PAGE_PARAM_TYPE_NEW;
  const keptDraft = useKeptAdDraft({ isNewAd, isGuest, onRestoreLocalImages });
  const [startedOver, setStartedOver] = useState(false);
  const keptValues = keptDraft.status === 'restored' && !startedOver;
  const [photoUploads, setPhotoUploads] = useState(null);
  const [autoSendFailed, setAutoSendFailed] = useState(false);
  const saveTimeoutRef = useRef(null);
  const unsavedValuesRef = useRef(null);

  // Leaving the form saves what was typed in the last half second
  useEffect(
    () => () => {
      window.clearTimeout(saveTimeoutRef.current);
      if (unsavedValuesRef.current) {
        saveAdDraftValues(unsavedValuesRef.current).catch(() => {});
      }
    },
    []
  );

  const { publicData, state } = listing?.attributes || {};
  const listingTypes = config.listing.listingTypes;
  const listingFields = config.listing.listingFields;
  const listingCategories = config.categoryConfiguration.categories || [];
  const categoryKey = config.categoryConfiguration.key;

  const { hasExistingListingType, existingListingTypeInfo } = hasSetListingType(publicData || {});
  const hasValidExistingListingType =
    hasExistingListingType &&
    !!listingTypes.find(
      conf =>
        conf.listingType === existingListingTypeInfo.listingType &&
        conf.transactionType?.unitType === existingListingTypeInfo.unitType
    );

  const validPreselectedListingType =
    pathParams?.type === LISTING_PAGE_PARAM_TYPE_NEW && !!locationSearch?.listingType
      ? listingTypes.find(conf => conf.listingType === locationSearch.listingType)
      : null;

  // Select the correct listing type on initialization when it comes from the URL.
  useEffect(() => {
    if (!hasExistingListingType && validPreselectedListingType && onListingTypeChange) {
      onListingTypeChange(validPreselectedListingType);
    }
  }, []);

  const defaultInitialValues = getInitialValues({
    listing,
    images,
    locationSearch,
    existingListingTypeInfo,
    listingTypes,
    listingFields,
    listingCategories,
    categoryKey,
  });
  // The form opens right away and starts again with the kept values once they've loaded
  const initialValues =
    keptValues && keptDraft.values
      ? { ...defaultInitialValues, ...keptDraft.values, images: defaultInitialValues.images }
      : defaultInitialValues;

  const selectedListingType = initialValues.listingType;
  const listingTypeConfig = listingTypes.find(conf => conf.listingType === selectedListingType);
  const maxImages = getListingImageMaxCount(listingTypeConfig);
  // Respect the listing type's default listing fields (Console > Listing types).
  const showPrice = displayPrice(listingTypeConfig);
  const showDescription = displayDescription(listingTypeConfig);
  const showPhotos = requireListingImage(listingTypeConfig);

  const hasListingTypesSet = listingTypes?.length > 0;
  const canShowForm =
    hasListingTypesSet && (!hasExistingListingType || hasValidExistingListingType);
  const isPublished = listing?.id && state !== LISTING_STATE_DRAFT;

  const headingId = isPublished ? 'EditListingAdPanel.editTitle' : 'EditListingAdPanel.title';
  const submitButtonText = intl.formatMessage({
    id: isPublished ? 'EditListingAdPanel.saveChanges' : 'EditListingAdPanel.submit',
  });

  const submitAd = values => {
    const {
      title,
      description,
      price,
      images: submittedImages,
      listingType,
      transactionProcessAlias,
      unitType,
      addImage,
      ...rest
    } = values;

    const nestedCategories = pickCategoryFields(rest, categoryKey, 1, listingCategories);
    // Remove old categories by explicitly saving null for them.
    const cleanedNestedCategories = {
      ...[1, 2, 3].reduce((a, i) => ({ ...a, [`${categoryKey}${i}`]: null }), {}),
      ...nestedCategories,
    };
    // Fields that don't belong to the selected listing type / category are saved as null.
    // The typed-in make / model are cleared when Others / Other Models isn't selected
    const publicListingFields = clearUnusedOtherFields(
      pickListingFieldsData(rest, 'public', listingType, nestedCategories, listingFields)
    );
    const privateListingFields = pickListingFieldsData(
      rest,
      'private',
      listingType,
      nestedCategories,
      listingFields
    );
    const descriptionMaybe = showDescription ? { description: (description || '').trim() } : {};
    const priceMaybe = showPrice ? { price } : {};
    const imagesMaybe = showPhotos ? { images: submittedImages } : {};

    onSubmit({
      title: title.trim(),
      ...descriptionMaybe,
      ...priceMaybe,
      ...imagesMaybe,
      publicData: {
        listingType,
        transactionProcessAlias,
        unitType,
        ...cleanedNestedCategories,
        ...publicListingFields,
      },
      privateData: privateListingFields,
      ...setNoAvailabilityForUnbookableListings(transactionProcessAlias),
    });
  };

  // JDM: photos kept in the browser while the seller was signed out upload now, in order.
  const uploadKeptPhotos = submittedImages => {
    const kept = (submittedImages || []).filter(isKeptLocally);
    if (kept.length === 0) {
      return Promise.resolve(submittedImages);
    }
    setPhotoUploads({ done: 0, total: kept.length });
    return (submittedImages || [])
      .reduce(
        (chain, image) =>
          chain.then(uploaded => {
            if (!isKeptLocally(image)) {
              return [...uploaded, image];
            }
            return onImageUpload({ id: image.id, file: image.file }, listingImageConfig).then(
              response => {
                setPhotoUploads(p => (p ? { ...p, done: p.done + 1 } : p));
                return [...uploaded, response.data];
              }
            );
          }),
        Promise.resolve([])
      )
      .finally(() => setPhotoUploads(null));
  };

  // JDM (client feedback V1 #11): a signed-out seller's Submit keeps the ad in the browser and
  // opens Sign up (with Log in). They come back here signed in and the ad is sent for them.
  const sendGuestToSignup = values => {
    const signupPath = pathByRouteName('SignupPage', routeConfiguration);
    const from = pathByRouteName('NewListingPage', routeConfiguration);
    return saveAdDraftValues(values, { submitRequested: true })
      .catch(() => {
        // Not kept in this browser: the note under the photos already says so
      })
      .then(() => history.push(signupPath, { from }));
  };

  const handleSubmit = values => {
    if (isGuest) {
      window.clearTimeout(saveTimeoutRef.current);
      unsavedValuesRef.current = null;
      return sendGuestToSignup(values);
    }
    if (keptDraft.submitRequested) {
      // Sent once: a reload after a failed send shows the form instead of sending again
      setAdDraftSubmitRequested(false).catch(() => {});
    }
    return uploadKeptPhotos(values.images)
      .then(uploadedImages => submitAd({ ...values, images: uploadedImages }))
      .catch(() => {
        // A failed photo upload is shown on the form (uploadImageError); the photo stays
        setAutoSendFailed(true);
      });
  };

  // Signed-out sellers' changes are kept in the browser as they type
  const handleValuesChange = values => {
    window.clearTimeout(saveTimeoutRef.current);
    unsavedValuesRef.current = values;
    saveTimeoutRef.current = window.setTimeout(() => {
      unsavedValuesRef.current = null;
      saveAdDraftValues(values).catch(() => {});
    }, AD_DRAFT_SAVE_DELAY_MS);
  };

  const startOver = () => {
    window.clearTimeout(saveTimeoutRef.current);
    unsavedValuesRef.current = null;
    clearAdDraft().catch(() => {});
    (images || []).filter(isKeptLocally).forEach(image => onRemoveImage(image.id));
    setStartedOver(true);
  };

  return (
    <main className={classNames(rootClassName || css.root)}>
      <UpdatePageTitle
        panelHeading={intl.formatMessage(
          { id: headingId },
          { listingTitle: listing?.attributes?.title || '' }
        )}
      />
      {isPublished ? null : (
        <NamedLink name="CMSPage" params={{ pageId: 'sell' }} className={css.backLink}>
          <span aria-hidden="true">‹</span>
          <FormattedMessage id="EditListingAdPanel.backToSellPage" />
        </NamedLink>
      )}
      <header className={css.header}>
        <H1 rootClassName={css.title}>
          <FormattedMessage
            id={headingId}
            values={{ listingTitle: isPublished ? <ListingLink listing={listing} /> : null }}
          />
        </H1>
        {isPublished ? null : (
          <>
            <p className={css.intro}>
              <FormattedMessage id="EditListingAdPanel.requiredInfo" />
            </p>
            <p className={css.intro}>
              <FormattedMessage id="EditListingAdPanel.reviewInfo" />
            </p>
          </>
        )}
      </header>

      {keptDraft.submitRequested && !startedOver && !autoSendFailed ? (
        <p className={css.notice} role="status">
          <FormattedMessage id="EditListingAdPanel.sendingKeptAd" />
        </p>
      ) : keptValues ? (
        <p className={css.notice} role="status">
          <FormattedMessage id="EditListingAdPanel.keptAdRestored" />{' '}
          <InlineTextButton type="button" className={css.noticeAction} onClick={startOver}>
            <FormattedMessage id="EditListingAdPanel.startOver" />
          </InlineTextButton>
        </p>
      ) : isGuest ? (
        <p className={css.notice}>
          <FormattedMessage id="EditListingAdPanel.guestInfo" />
        </p>
      ) : null}

      {isGuest && adDraftStorageFailed ? (
        <p className={css.warning} role="alert">
          <FormattedMessage id="EditListingAdPanel.photosNotKept" />
        </p>
      ) : null}

      {canShowForm ? (
        <EditListingAdForm
          // Starts again only when kept values arrive (or the seller starts over)
          key={keptValues ? 'kept' : startedOver ? 'started-over' : 'fresh'}
          className={css.form}
          initialValues={initialValues}
          onSubmit={handleSubmit}
          saveActionMsg={submitButtonText}
          selectableListingTypes={listingTypes.map(conf =>
            getTransactionInfo({
              listingTypes: [conf],
              existingListingTypeInfo: {},
              includeLabel: true,
            })
          )}
          hasPredefinedListingType={hasExistingListingType || !!validPreselectedListingType}
          onListingTypeChange={onListingTypeChange}
          selectableCategories={listingCategories}
          categoryPrefix={categoryKey}
          listingFieldsConfig={listingFields}
          currency={listing?.attributes?.price?.currency || config.currency}
          listingMinimumPriceSubUnits={config.listingMinimumPriceSubUnits}
          images={images}
          onImageUpload={onImageUpload}
          onRemoveImage={onRemoveImage}
          listingImageConfig={listingImageConfig}
          maxImages={maxImages}
          showPrice={showPrice}
          showDescription={showDescription}
          showPhotos={showPhotos}
          disabled={disabled}
          ready={ready}
          updated={panelUpdated}
          updateInProgress={updateInProgress || !!photoUploads}
          fetchErrors={errors}
          autoSubmit={keptDraft.submitRequested && !startedOver}
          autoSubmitImageCount={keptDraft.imageIds.length}
          onAutoSubmitInvalid={() => setAutoSendFailed(true)}
          // Not before the kept ad has loaded, so empty defaults never overwrite it
          onValuesChange={
            isGuest && isNewAd && keptDraft.status !== 'loading' ? handleValuesChange : null
          }
          statusNote={
            photoUploads
              ? intl.formatMessage(
                  { id: 'EditListingAdPanel.uploadingKeptPhotos' },
                  { done: photoUploads.done, total: photoUploads.total }
                )
              : null
          }
        />
      ) : (
        <ErrorMessage
          marketplaceName={config.marketplaceName}
          noListingTypesSet={!hasListingTypesSet}
          invalidExistingListingType={!hasValidExistingListingType}
        />
      )}
    </main>
  );
};

export default EditListingAdPanel;
