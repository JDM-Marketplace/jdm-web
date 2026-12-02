import React, { useEffect } from 'react';
import { compose } from 'redux';
import { withRouter } from 'react-router-dom';
import { connect } from 'react-redux';

// Import configs and util modules
import { useIntl } from '../../util/reactIntl';
import { types as sdkTypes } from '../../util/sdkLoader';
import {
  LISTING_PAGE_PARAM_TYPE_DRAFT,
  LISTING_PAGE_PARAM_TYPE_NEW,
  LISTING_PAGE_PARAM_TYPES,
  NO_ACCESS_PAGE_POST_LISTINGS,
  NO_ACCESS_PAGE_USER_PENDING_APPROVAL,
  createSlug,
  parse,
} from '../../util/urlHelpers';

import { LISTING_STATE_DRAFT, LISTING_STATE_PENDING_APPROVAL, propTypes } from '../../util/types';
import { isErrorNoPermissionToPostListings } from '../../util/errors';
import { ensureOwnListing } from '../../util/data';
import { listingImageApiId, listingImageIdString } from './EditListingPage.shared';
import { hasPermissionToPostListings, isUserAuthorized } from '../../util/userHelpers';
import { getMarketplaceEntities } from '../../ducks/marketplaceData.duck';
import { manageDisableScrolling, isScrollingDisabled } from '../../ducks/ui.duck';
import {
  stripeAccountClearError,
  getStripeConnectAccountLink,
} from '../../ducks/stripeConnectAccount.duck';

// Import shared components
import { NamedRedirect, Page } from '../../components';
import TopbarContainer from '../../containers/TopbarContainer/TopbarContainer';

// Import modules from this directory
import {
  requestFetchAvailabilityExceptions,
  requestAddAvailabilityException,
  requestDeleteAvailabilityException,
  requestCreateListingDraft,
  requestPublishListingDraft,
  requestUpdateListing,
  requestImageUpload,
  removeListingImageFromAd,
  restoreLocalImages,
  requestHoldListingUntilEmailVerified,
  savePayoutDetails,
  selectFileUploads,
  selectFileUploadsDisabled,
  selectHasPendingFileUploads,
  selectAllFilesUploadedAndVerified,
  uploadFile,
  clearUploadedFiles,
  downloadFile,
  resetNewListingState,
} from './EditListingPage.duck';
import EditListingWizard from './EditListingWizard/EditListingWizard';
import css from './EditListingPage.module.css';

const STRIPE_ONBOARDING_RETURN_URL_SUCCESS = 'success';
const STRIPE_ONBOARDING_RETURN_URL_FAILURE = 'failure';
const STRIPE_ONBOARDING_RETURN_URL_TYPES = [
  STRIPE_ONBOARDING_RETURN_URL_SUCCESS,
  STRIPE_ONBOARDING_RETURN_URL_FAILURE,
];

const { UUID } = sdkTypes;

// Pick images that are currently attached to listing entity and images that are going to be attached.
// Avoid duplicates and images that should be removed.
const pickRenderableImages = (
  currentListing,
  uploadedImages,
  uploadedImageIdsInOrder = [],
  removedImageIds = []
) => {
  // Images are passed to EditListingForm so that it can generate thumbnails out of them
  const currentListingImages = currentListing && currentListing.images ? currentListing.images : [];
  // Images not yet connected to the listing
  const unattachedImages = uploadedImageIdsInOrder.map(i => uploadedImages[i]);
  const allImages = currentListingImages.concat(unattachedImages);
  const removedImageIdStrings = new Set(removedImageIds.map(listingImageIdString).filter(Boolean));

  const pickImagesAndIds = (imgs, img) => {
    const apiId = listingImageApiId(img);
    const idString = listingImageIdString(apiId);
    // Pick only unique images that are not marked to be removed
    const shouldInclude =
      idString && !imgs.imageIdStrings.has(idString) && !removedImageIdStrings.has(idString);
    if (shouldInclude) {
      imgs.imageEntities.push(img);
      imgs.imageIdStrings.add(idString);
    }
    return imgs;
  };

  // Return array of image entities. Something like: [{ id, imageId, type, attributes }, ...]
  return allImages.reduce(pickImagesAndIds, { imageEntities: [], imageIdStrings: new Set() })
    .imageEntities;
};

/**
 * The EditListingPage component.
 *
 * @component
 * @param {Object} props
 * @param {propTypes.currentUser} props.currentUser - The current user
 * @param {propTypes.error} [props.createStripeAccountError] - The create stripe account error
 * @param {boolean} [props.fetchInProgress] - Whether the fetch is in progress
 * @param {propTypes.error} [props.fetchStripeAccountError] - The fetch stripe account error
 * @param {Function} [props.getOwnListing] - The get own listing function
 * @param {propTypes.error} props.getAccountLinkError - The get account link error
 * @param {boolean} props.getAccountLinkInProgress - Whether the get account link is in progress
 * @param {Function} props.onFetchExceptions - The on fetch exceptions function
 * @param {Function} props.onAddAvailabilityException - The on add availability exception function
 * @param {Function} props.onDeleteAvailabilityException - The on delete availability exception function
 * @param {Function} props.onCreateListingDraft - The on create listing draft function
 * @param {Function} props.onPublishListingDraft - The on publish listing draft function
 * @param {Function} props.onUpdateListing - The on update listing function
 * @param {Function} props.onImageUpload - The on image upload function
 * @param {Function} props.onRemoveListingImage - The on remove listing image function
 * @param {Function} props.onManageDisableScrolling - The on manage disable scrolling function
 * @param {Function} props.onPayoutDetailsChange - The on payout details change function
 * @param {Function} props.onPayoutDetailsSubmit - The on payout details submit function
 * @param {Function} props.onGetStripeConnectAccountLink - The get StripeConnectAccountLink function
 * @param {Object} props.history - The history object
 * @param {Function} props.history.push - The push function
 * @param {Object} props.location - The location object
 * @param {string} props.location.search - The search string
 * @param {Object} props.page - The page object (state of the EditListingPage)
 * @param {Object} props.params - The params object
 * @param {string} props.params.id - The id of the listing
 * @param {string} props.params.slug - The slug of the listing
 * @param {string} props.params.tab - The tab of the wizard
 * @param {string} props.params.type - The type of the listing (new, draft, pendingApproval)
 * @param {string} props.params.returnURLType - The return URL type (success or failure for stripe onboarding)
 * @param {boolean} props.scrollingDisabled - Whether the scrolling is disabled
 * @param {boolean} [props.stripeAccountFetched] - Whether the stripe account is fetched
 * @param {Object} [props.stripeAccount] - The stripe account object
 * @param {Object} [props.updateStripeAccountError] - The update stripe account error
 * @param {Array} props.fileUploads - Array of file upload state objects from redux
 * @param {boolean} props.hasPendingFileUploads - Whether any file in redux state is currently uploading
 * @param {boolean} props.allFilesUploadedAndVerified - Whether all files in redux state have been successfully uploaded and verified
 * @param {boolean} props.fileUploadsDisabled - Whether file uploads were disabled at runtime
 * @param {Function} props.onUploadFile - Initiates a file upload and starts verification polling
 * @param {Function} props.onClearUploadedFiles - Removes file entries from redux state by tempId
 * @param {Function} props.onDownloadFile - Requests a temporary download URL and opens it
 * @returns {JSX.Element}
 */
export const EditListingPageComponent = props => {
  const intl = useIntl();
  const { onResetNewListingState } = props;

  // JDM: when leaving the page (e.g. after a new ad is published and we redirect to the
  // "submitted" page), forget that ad. Otherwise the next "Post a new listing" visit
  // still sees it as just published and redirects straight back to the submitted page.
  useEffect(() => {
    return () => {
      if (onResetNewListingState) {
        onResetNewListingState();
      }
    };
  }, [onResetNewListingState]);
  const {
    currentUser,
    createStripeAccountError,
    fetchInProgress,
    fetchStripeAccountError,
    getOwnListing,
    getAccountLinkError,
    getAccountLinkInProgress,
    history,
    onFetchExceptions,
    onAddAvailabilityException,
    onDeleteAvailabilityException,
    onCreateListingDraft,
    onPublishListingDraft,
    onUpdateListing,
    onImageUpload,
    onRemoveListingImage,
    onManageDisableScrolling,
    onPayoutDetailsSubmit,
    onPayoutDetailsChange,
    onGetStripeConnectAccountLink,
    page,
    params,
    location,
    scrollingDisabled,
    stripeAccountFetched,
    stripeAccount,
    updateStripeAccountError,
    authScopes,
    fileUploads,
    fileUploadsDisabled,
    hasPendingFileUploads,
    allFilesUploadedAndVerified,
    onUploadFile,
    onClearUploadedFiles,
    onDownloadFile,
    isAuthenticated,
    onHoldListingUntilEmailVerified,
    onRestoreLocalImages,
  } = props;

  const { id, type, returnURLType } = params;
  const isNewURI = type === LISTING_PAGE_PARAM_TYPE_NEW;
  const isDraftURI = type === LISTING_PAGE_PARAM_TYPE_DRAFT;
  const isNewListingFlow = isNewURI || isDraftURI;

  const listingId = page.submittedListingId || (id ? new UUID(id) : null);
  const currentListing = ensureOwnListing(getOwnListing(listingId));
  const { state: currentListingState } = currentListing.attributes;

  const hasPostingRights = hasPermissionToPostListings(currentUser);
  const hasPostingRightsError = isErrorNoPermissionToPostListings(page.publishListingError?.error);
  const shouldRedirectNoPostingRights =
    !!currentUser?.id && ((isNewListingFlow && !hasPostingRights) || hasPostingRightsError);

  const isPastDraft = currentListingState && currentListingState !== LISTING_STATE_DRAFT;
  const shouldRedirectAfterPosting = isNewListingFlow && listingId && isPastDraft;

  const hasStripeOnboardingDataIfNeeded = returnURLType ? !!currentUser?.id : true;
  const showWizard = hasStripeOnboardingDataIfNeeded && (isNewURI || currentListing.id);

  // JDM: signed-out visitors can fill in a new ad and sign up when they submit it (client
  // feedback V1 #11). Any other ad page (a draft, editing an ad) needs them to log in first.
  const isGuest = !isAuthenticated;
  const heldListing = page.heldListingId
    ? ensureOwnListing(getOwnListing(page.heldListingId))
    : null;

  if (isGuest && !isNewURI) {
    return (
      <NamedRedirect
        name="LoginPage"
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  } else if (isNewListingFlow && heldListing?.id) {
    // The ad is saved and waits for the seller to verify their email
    return (
      <NamedRedirect
        name="ListingSubmittedPage"
        params={{
          id: heldListing.id.uuid,
          slug: createSlug(heldListing.attributes.title || ''),
        }}
      />
    );
  } else if (!isGuest && !isUserAuthorized(currentUser)) {
    return (
      <NamedRedirect
        name="NoAccessPage"
        params={{ missingAccessRight: NO_ACCESS_PAGE_USER_PENDING_APPROVAL }}
      />
    );
  } else if (shouldRedirectNoPostingRights) {
    return (
      <NamedRedirect
        name="NoAccessPage"
        params={{ missingAccessRight: NO_ACCESS_PAGE_POST_LISTINGS }}
      />
    );
  } else if (shouldRedirectAfterPosting) {
    const isPendingApproval =
      currentListing && currentListingState === LISTING_STATE_PENDING_APPROVAL;

    // If page has already listingId (after submit) and current listings exist
    // redirect to listing page
    const listingSlug = currentListing ? createSlug(currentListing.attributes.title) : null;

    // JDM: new ads wait for operator approval, show the "We'll take care of the rest" page.
    const redirectProps = isPendingApproval
      ? {
          name: 'ListingSubmittedPage',
          params: {
            id: listingId.uuid,
            slug: listingSlug,
          },
        }
      : {
          name: 'ListingPage',
          params: {
            id: listingId.uuid,
            slug: listingSlug,
          },
        };

    return <NamedRedirect {...redirectProps} />;
  } else if (showWizard) {
    const {
      createListingDraftError = null,
      publishListingError = null,
      updateListingError = null,
      showListingsError = null,
      uploadImageError = null,
      setStockError = null,
      uploadedImages,
      uploadedImagesOrder,
      removedImageIds,
      addExceptionError = null,
      deleteExceptionError = null,
    } = page;
    const errors = {
      createListingDraftError,
      publishListingError,
      updateListingError,
      showListingsError,
      uploadImageError,
      setStockError,
      createStripeAccountError,
      addExceptionError,
      deleteExceptionError,
      holdListingError: page.holdListingError,
    };
    // TODO: is this dead code? (shouldRedirectAfterPosting is checked before)
    const newListingPublished =
      isDraftURI && currentListing && currentListingState !== LISTING_STATE_DRAFT;

    // Show form if user is posting a new listing or editing existing one
    const disableForm = page.redirectToListing && !showListingsError;
    const images = pickRenderableImages(
      currentListing,
      uploadedImages,
      uploadedImagesOrder,
      removedImageIds
    );

    const titleId = isNewListingFlow
      ? 'EditListingPage.titleCreateListing'
      : 'EditListingPage.titleEditListing';

    return (
      <Page title={intl.formatMessage({ id: titleId })} scrollingDisabled={scrollingDisabled}>
        {/* Sticky like the shared layouts (LayoutSingleColumn), which this page doesn't use */}
        <div className={css.topbar}>
          <TopbarContainer
            mobileRootClassName={css.mobileTopbar}
            desktopClassName={css.desktopTopbar}
            mobileClassName={css.mobileTopbar}
          />
        </div>
        <EditListingWizard
          id="EditListingWizard"
          className={css.wizard}
          params={params}
          locationSearch={parse(location.search)}
          disabled={disableForm}
          errors={errors}
          fetchInProgress={fetchInProgress}
          newListingPublished={newListingPublished}
          history={history}
          images={images}
          listing={currentListing}
          weeklyExceptionQueries={page.weeklyExceptionQueries}
          monthlyExceptionQueries={page.monthlyExceptionQueries}
          allExceptions={page.allExceptions}
          onFetchExceptions={onFetchExceptions}
          onAddAvailabilityException={onAddAvailabilityException}
          onDeleteAvailabilityException={onDeleteAvailabilityException}
          onUpdateListing={onUpdateListing}
          onCreateListingDraft={onCreateListingDraft}
          onPublishListingDraft={onPublishListingDraft}
          onPayoutDetailsChange={onPayoutDetailsChange}
          onPayoutDetailsSubmit={onPayoutDetailsSubmit}
          onGetStripeConnectAccountLink={onGetStripeConnectAccountLink}
          getAccountLinkInProgress={getAccountLinkInProgress}
          onImageUpload={onImageUpload}
          onRemoveImage={onRemoveListingImage}
          currentUser={currentUser}
          onManageDisableScrolling={onManageDisableScrolling}
          stripeOnboardingReturnURL={params.returnURLType}
          updatedTab={page.updatedTab}
          updateInProgress={
            page.updateInProgress || page.createListingDraftInProgress || page.holdListingInProgress
          }
          payoutDetailsSaveInProgress={page.payoutDetailsSaveInProgress}
          payoutDetailsSaved={page.payoutDetailsSaved}
          stripeAccountFetched={stripeAccountFetched}
          stripeAccount={stripeAccount}
          stripeAccountError={
            createStripeAccountError || updateStripeAccountError || fetchStripeAccountError
          }
          stripeAccountLinkError={getAccountLinkError}
          authScopes={authScopes}
          titleId={titleId}
          fileUploads={fileUploads}
          fileUploadsDisabled={fileUploadsDisabled}
          hasPendingFileUploads={hasPendingFileUploads}
          allFilesUploadedAndVerified={allFilesUploadedAndVerified}
          onUploadFile={onUploadFile}
          onClearUploadedFiles={onClearUploadedFiles}
          onDownloadFile={onDownloadFile}
          isGuest={isGuest}
          adDraftStorageFailed={page.adDraftStorageFailed}
          onRestoreLocalImages={onRestoreLocalImages}
          onHoldListingUntilEmailVerified={onHoldListingUntilEmailVerified}
        />
      </Page>
    );
  } else {
    // If user has come to this page through a direct link to edit existing listing,
    // we need to load it first.
    const loadingPageMsg = {
      id: 'EditListingPage.loadingListingData',
    };
    return (
      <Page title={intl.formatMessage(loadingPageMsg)} scrollingDisabled={scrollingDisabled}>
        {/* Sticky like the shared layouts (LayoutSingleColumn), which this page doesn't use */}
        <div className={css.topbar}>
          <TopbarContainer
            mobileRootClassName={css.mobileTopbar}
            desktopClassName={css.desktopTopbar}
            mobileClassName={css.mobileTopbar}
          />
        </div>
      </Page>
    );
  }
};

const mapStateToProps = state => {
  const page = state.EditListingPage;
  const {
    getAccountLinkInProgress,
    getAccountLinkError,
    createStripeAccountInProgress,
    createStripeAccountError,
    updateStripeAccountError,
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
  } = state.stripeConnectAccount;

  const getOwnListing = id => {
    const listings = getMarketplaceEntities(state, [{ id, type: 'ownListing' }]);
    return listings.length === 1 ? listings[0] : null;
  };

  const { authScopes, isAuthenticated } = state.auth;

  return {
    getAccountLinkInProgress,
    getAccountLinkError,
    createStripeAccountError,
    updateStripeAccountError,
    fetchStripeAccountError,
    stripeAccount,
    stripeAccountFetched,
    currentUser: state.user.currentUser,
    fetchInProgress: createStripeAccountInProgress,
    getOwnListing,
    page,
    scrollingDisabled: isScrollingDisabled(state),
    authScopes,
    isAuthenticated,
    fileUploads: selectFileUploads(state),
    fileUploadsDisabled: selectFileUploadsDisabled(state),
    hasPendingFileUploads: selectHasPendingFileUploads(state),
    allFilesUploadedAndVerified: selectAllFilesUploadedAndVerified(state),
  };
};

const mapDispatchToProps = dispatch => ({
  onFetchExceptions: params => dispatch(requestFetchAvailabilityExceptions(params)),
  onAddAvailabilityException: params => dispatch(requestAddAvailabilityException(params)),
  onDeleteAvailabilityException: params => dispatch(requestDeleteAvailabilityException(params)),

  onUpdateListing: (tab, values, config) => dispatch(requestUpdateListing(tab, values, config)),
  onCreateListingDraft: (values, config) => dispatch(requestCreateListingDraft(values, config)),
  onPublishListingDraft: listingId => dispatch(requestPublishListingDraft(listingId)),
  onImageUpload: (data, listingImageConfig) =>
    dispatch(requestImageUpload(data, listingImageConfig)),
  onManageDisableScrolling: (componentId, disableScrolling) =>
    dispatch(manageDisableScrolling(componentId, disableScrolling)),
  onPayoutDetailsChange: () => dispatch(stripeAccountClearError()),
  onPayoutDetailsSubmit: (values, isUpdateCall) =>
    dispatch(savePayoutDetails(values, isUpdateCall)),
  onGetStripeConnectAccountLink: params => dispatch(getStripeConnectAccountLink(params)),
  onRemoveListingImage: imageId => dispatch(removeListingImageFromAd(imageId)),
  onRestoreLocalImages: images => dispatch(restoreLocalImages(images)),
  onHoldListingUntilEmailVerified: listingId =>
    dispatch(requestHoldListingUntilEmailVerified(listingId)),
  onUploadFile: (file, tempId) => dispatch(uploadFile(file, tempId)),
  onClearUploadedFiles: tempIds => dispatch(clearUploadedFiles(tempIds)),
  onDownloadFile: fileAttachmentId => dispatch(downloadFile(fileAttachmentId)),
  onResetNewListingState: () => dispatch(resetNewListingState()),
});

// Note: it is important that the withRouter HOC is **outside** the
// connect HOC, otherwise React Router won't rerender any Route
// components since connect implements a shouldComponentUpdate
// lifecycle hook.
//
// See: https://github.com/ReactTraining/react-router/issues/4671
const EditListingPage = compose(
  withRouter,
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(EditListingPageComponent);

export default EditListingPage;
