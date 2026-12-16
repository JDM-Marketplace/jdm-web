/**
 * Sends a buyer's message about a JDM listing (inquiry process). One conversation per buyer and
 * listing (client feedback V1 #24, no duplicate enquiries): if the buyer already has one about
 * this listing, the message is added to it. Otherwise a new inquiry is started, with the message
 * saved the same way as on the inquiry checkout page (protectedData.inquiryMessage).
 *
 * Used by the listing page's "Message Seller" pop-up and by the email verification page, which
 * sends messages that waited for the buyer's verification (ducks/awaitingVerification.js).
 */
import * as log from './log';
import { getProcess } from '../transactions/transaction';

const findInquiryForListing = (sdk, listingId, processName) =>
  Promise.resolve()
    .then(() =>
      sdk.transactions.query({ only: 'order', listingId, processNames: processName, perPage: 1 })
    )
    .then(response => response.data.data[0]?.id || null)
    .catch(e => {
      log.error(e, 'inquiry-existing-conversation-lookup-failed', { listingId: listingId?.uuid });
      return null;
    });

/**
 * @param {Object} sdk
 * @param {Object} listing listing entity (needs publicData.transactionProcessAlias)
 * @param {string} message
 * @param {Object} [protectedData] transaction data for a new inquiry (e.g. unitType)
 * @returns {Promise<Object>} the conversation's transaction id
 */
export const sendInquiryMessage = (sdk, listing, message, protectedData = {}) => {
  const processAlias = listing?.attributes?.publicData?.transactionProcessAlias;
  const listingId = listing?.id;
  const [processName] = `${processAlias}`.split('/');
  const transitions = getProcess(processName)?.transitions;

  const startInquiry = () =>
    sdk.transactions
      .initiate({
        transition: transitions.INQUIRE_WITHOUT_PAYMENT,
        processAlias,
        params: { listingId, protectedData: { ...protectedData, inquiryMessage: message } },
      })
      .then(response => response.data.data.id);

  const addToConversation = transactionId =>
    sdk.messages.send({ transactionId, content: message }).then(() => transactionId);

  return findInquiryForListing(sdk, listingId, processName).then(existingId =>
    existingId ? addToConversation(existingId) : startInquiry()
  );
};
