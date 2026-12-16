import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { FormattedMessage } from '../../../util/reactIntl';
import { sendVerificationEmail } from '../../../ducks/user.duck';
import { Heading, IconEmailSent, NamedLink, PrimaryButton } from '../../../components';

import {
  MESSAGE_NOTICE_FAILED,
  MESSAGE_NOTICE_HELD,
  MESSAGE_NOTICE_OWN_AD,
  MESSAGE_NOTICE_UNAVAILABLE,
} from './useJdmMessageSeller';
import css from './JdmMessageNotice.module.css';

// The message is kept on the account until the buyer verifies their email
const HeldForVerification = ({ authorDisplayName }) => {
  const dispatch = useDispatch();
  const { currentUser, sendVerificationEmailInProgress, sendVerificationEmailError } = useSelector(
    state => state.user
  );
  const [resent, setResent] = useState(false);
  const email = currentUser?.attributes?.email;

  const resend = () => {
    setResent(false);
    dispatch(sendVerificationEmail())
      .then(() => setResent(true))
      .catch(() => {
        // Shown from sendVerificationEmailError
      });
  };

  return (
    <div className={css.held}>
      <IconEmailSent className={css.icon} />
      <Heading as="h2" rootClassName={css.heading}>
        <FormattedMessage id="JdmMessageNotice.heldHeading" />
      </Heading>
      <p className={css.text}>
        <FormattedMessage
          id="JdmMessageNotice.heldText"
          values={{
            authorDisplayName,
            email: <strong className={css.email}>{email}</strong>,
          }}
        />
      </p>
      <PrimaryButton
        type="button"
        className={css.resend}
        onClick={resend}
        inProgress={sendVerificationEmailInProgress}
        disabled={sendVerificationEmailInProgress}
      >
        <FormattedMessage id="JdmMessageNotice.resend" />
      </PrimaryButton>
      <p className={css.status} role="status">
        {sendVerificationEmailError ? (
          <FormattedMessage id="JdmMessageNotice.resendFailed" />
        ) : resent ? (
          <FormattedMessage id="JdmMessageNotice.resent" />
        ) : null}
      </p>
      <p className={css.helper}>
        <FormattedMessage id="JdmMessageNotice.wrongEmail" />{' '}
        <NamedLink name="ContactDetailsPage">
          <FormattedMessage id="JdmMessageNotice.changeEmail" />
        </NamedLink>
      </p>
    </div>
  );
};

/**
 * What the "Message Seller" box says when the message can't go straight to the seller
 * (client feedback V1 #10).
 *
 * @component
 * @param {Object} props
 * @param {string} props.notice one of the MESSAGE_NOTICE_* values
 * @param {string} props.authorDisplayName
 * @returns {JSX.Element|null}
 */
const JdmMessageNotice = props => {
  const { notice, authorDisplayName } = props;
  if (notice === MESSAGE_NOTICE_HELD) {
    return <HeldForVerification authorDisplayName={authorDisplayName} />;
  }
  const id =
    notice === MESSAGE_NOTICE_OWN_AD
      ? 'JdmMessageNotice.ownAd'
      : notice === MESSAGE_NOTICE_UNAVAILABLE
      ? 'JdmMessageNotice.unavailable'
      : notice === MESSAGE_NOTICE_FAILED
      ? 'JdmMessageNotice.failed'
      : null;
  return id ? (
    <p className={css.note} role="alert">
      <FormattedMessage id={id} />
    </p>
  ) : null;
};

export default JdmMessageNotice;
