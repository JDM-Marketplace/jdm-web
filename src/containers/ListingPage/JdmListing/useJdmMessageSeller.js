import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';

import { LISTING_STATE_PUBLISHED } from '../../../util/types';
import { createResourceLocatorString } from '../../../util/routes';
import {
  NO_ACCESS_PAGE_INITIATE_TRANSACTIONS,
  NO_ACCESS_PAGE_USER_PENDING_APPROVAL,
} from '../../../util/urlHelpers';
import { hasPermissionToInitiateTransactions, isUserAuthorized } from '../../../util/userHelpers';
import {
  clearKeptMessage,
  getKeptMessage,
  keepMessage,
  markKeptMessageHandled,
} from '../../../util/keptMessages';
import { holdMessageUntilEmailVerified } from '../../../ducks/awaitingVerification';

// What the message box shows instead of (or above) the form
export const MESSAGE_NOTICE_HELD = 'held';
export const MESSAGE_NOTICE_OWN_AD = 'ownAd';
export const MESSAGE_NOTICE_UNAVAILABLE = 'unavailable';
export const MESSAGE_NOTICE_FAILED = 'failed';

/**
 * JDM "Message Seller" (client feedback V1 #10): anyone can open the message box and type.
 *
 * - Signed out: Send keeps the message in the browser and opens Log in (with a Sign up tab).
 *   Back on the listing, signed in, the message is sent (within an hour of pressing Send).
 * - Email not verified: the message is kept on the account and sent when they verify
 *   (ducks/awaitingVerification.js); the box asks them to verify.
 * - Verified: sent straight away, into their existing conversation about the ad if there is one.
 * - Their own ad, or an ad that isn't live any more: nothing is sent and the box says why.
 *
 * @param {Object} params
 * @returns {Object} message box state and handlers
 */
const useJdmMessageSeller = params => {
  const {
    listing,
    listingReady,
    listingId,
    isAuthenticated,
    currentUser,
    isOwnListing,
    location,
    history,
    routes,
    protectedData,
    onSendInquiry,
    modalOpen,
    setModalOpen,
  } = params;
  const dispatch = useDispatch();
  const [notice, setNotice] = useState(null);
  const [initialMessage, setInitialMessage] = useState(null);
  const autoSentRef = useRef(false);

  const isLive = listing?.attributes?.state === LISTING_STATE_PUBLISHED;
  const userLoaded = !!currentUser?.id;
  const listingLoaded = !!listingReady;

  const goToConversation = transactionId =>
    history.push(
      createResourceLocatorString('OrderDetailsPage', routes, { id: transactionId.uuid }, {})
    );

  const sendNow = message =>
    onSendInquiry(listing, message)
      .then(transactionId => {
        clearKeptMessage(listingId);
        setModalOpen(false);
        goToConversation(transactionId);
      })
      .catch(() => {
        // The error is shown in the form (sendInquiryError); the text stays there
      });

  const sendSignedIn = message => {
    if (isOwnListing) {
      clearKeptMessage(listingId);
      setNotice(MESSAGE_NOTICE_OWN_AD);
      return Promise.resolve();
    }
    if (!isLive) {
      setNotice(MESSAGE_NOTICE_UNAVAILABLE);
      return Promise.resolve();
    }
    if (currentUser?.attributes?.emailVerified) {
      return sendNow(message);
    }
    return dispatch(
      holdMessageUntilEmailVerified({ listingId: listing.id, message, protectedData })
    )
      .then(({ held }) => {
        if (!held) {
          // Verified meanwhile (e.g. in another tab)
          return sendNow(message);
        }
        clearKeptMessage(listingId);
        setNotice(MESSAGE_NOTICE_HELD);
        return null;
      })
      .catch(() => {
        setNotice(MESSAGE_NOTICE_FAILED);
      });
  };

  const goToLogin = () => {
    const from = `${location.pathname}${location.search}${location.hash}`;
    history.push(createResourceLocatorString('LoginPage', routes, {}, {}), {
      from,
      savedEntry: true,
    });
  };

  // "Message Seller"
  const openMessageBox = () => {
    if (isAuthenticated && userLoaded && !isUserAuthorized(currentUser)) {
      // Pending approval or banned: the template's "no access" page explains
      history.push(
        createResourceLocatorString(
          'NoAccessPage',
          routes,
          { missingAccessRight: NO_ACCESS_PAGE_USER_PENDING_APPROVAL },
          {}
        )
      );
      return;
    }
    if (isAuthenticated && userLoaded && !hasPermissionToInitiateTransactions(currentUser)) {
      history.push(
        createResourceLocatorString(
          'NoAccessPage',
          routes,
          { missingAccessRight: NO_ACCESS_PAGE_INITIATE_TRANSACTIONS },
          {}
        )
      );
      return;
    }
    const kept = getKeptMessage(listingId);
    setInitialMessage(kept?.message || null);
    setNotice(null);
    setModalOpen(true);
  };

  // The message box's Send
  const submitMessage = values => {
    const message = `${values.message || ''}`.trim();
    if (!isAuthenticated) {
      keepMessage(listingId, message, { sendRequested: true });
      setModalOpen(false);
      goToLogin();
      return Promise.resolve();
    }
    // Sending has started: a reload mustn't send it a second time
    markKeptMessageHandled(listingId);
    return sendSignedIn(message);
  };

  // Back on the listing after logging in: send what they wrote while signed out
  useEffect(() => {
    if (autoSentRef.current || !isAuthenticated || !userLoaded || !listingLoaded) {
      return;
    }
    const kept = getKeptMessage(listingId);
    if (!kept?.sendPending) {
      return;
    }
    autoSentRef.current = true;
    markKeptMessageHandled(listingId);
    if (!isUserAuthorized(currentUser) || !hasPermissionToInitiateTransactions(currentUser)) {
      // The text stays; Message Seller explains what's missing
      return;
    }
    setInitialMessage(kept.message);
    setNotice(null);
    setModalOpen(true);
    sendSignedIn(kept.message);
  }, [isAuthenticated, userLoaded, listingLoaded, listingId]);

  const closeMessageBox = () => {
    setModalOpen(false);
    setNotice(null);
  };

  return {
    isOpen: modalOpen,
    notice,
    initialValues: initialMessage ? { message: initialMessage } : undefined,
    openMessageBox,
    closeMessageBox,
    submitMessage,
    // Keeps what a signed-out buyer types, so closing the box doesn't lose it
    onMessageChange: message => {
      if (!isAuthenticated && message) {
        keepMessage(listingId, message);
      }
    },
  };
};

export default useJdmMessageSeller;
