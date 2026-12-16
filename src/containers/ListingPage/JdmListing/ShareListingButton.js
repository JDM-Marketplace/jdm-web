import React, { useEffect, useId, useRef, useState } from 'react';
import classNames from 'classnames';

import { FormattedMessage } from '../../../util/reactIntl';

import css from './ShareListingButton.module.css';

const STATUS_RESET_MS = 2500;

const copyToClipboard = text =>
  typeof navigator !== 'undefined' && navigator.clipboard?.writeText
    ? navigator.clipboard.writeText(text)
    : Promise.reject(new Error('Clipboard is not available'));

const enc = encodeURIComponent;

// Brand icons (Simple Icons, 24x24)
const NETWORKS = [
  {
    key: 'x',
    label: 'X',
    href: ({ url, title }) => `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}`,
    path:
      'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    href: ({ url, title }) => `https://wa.me/?text=${enc(`${title} ${url}`)}`,
    path:
      'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    href: ({ url }) => `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    path:
      'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  },
  {
    key: 'pinterest',
    label: 'Pinterest',
    href: ({ url, title }) =>
      `https://pinterest.com/pin/create/button/?url=${enc(url)}&description=${enc(title)}`,
    path:
      'M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z',
  },
];

const Icon = ({ children, className }) => (
  <svg
    className={classNames(css.icon, className)}
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const IconShareNodes = () => (
  <Icon>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </Icon>
);

const IconMail = () => (
  <Icon>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Icon>
);

const IconLink = () => (
  <Icon>
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </Icon>
);

const IconCheck = () => (
  <Icon>
    <path d="M20 6 9 17l-5-5" />
  </Icon>
);

const IconMore = () => (
  <Icon>
    <path d="M12 3v12M7 8l5-5 5 5" />
    <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </Icon>
);

/**
 * Share menu of the listing page (client feedback: Share next to the listing title). A pill
 * button opens a menu with X, WhatsApp, Facebook, Pinterest, Email, Copy link and, where the
 * browser has one, the system share sheet ("More options").
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {string} props.url absolute URL of the listing
 * @param {string} props.title listing title
 * @returns {JSX.Element}
 */
const ShareListingButton = props => {
  const { className, url, title } = props;
  const menuId = useId();
  const [isOpen, setIsOpen] = useState(false);
  // The share sheet exists only in the browser: checked after mount to keep SSR markup equal
  const [hasShareSheet, setHasShareSheet] = useState(false);
  // null | 'copied' | 'failed'
  const [status, setStatus] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const resetTimer = useRef(null);

  useEffect(() => {
    setHasShareSheet(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
    return () => clearTimeout(resetTimer.current);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handlePointerDown = e => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown, { passive: true });
    };
  }, [isOpen]);

  const close = ({ returnFocus = false } = {}) => {
    setIsOpen(false);
    if (returnFocus) {
      buttonRef.current?.focus();
    }
  };

  const showStatus = nextStatus => {
    clearTimeout(resetTimer.current);
    setStatus(nextStatus);
    resetTimer.current = setTimeout(() => setStatus(null), STATUS_RESET_MS);
  };

  const handleCopy = () =>
    copyToClipboard(url).then(() => showStatus('copied'), () => showStatus('failed'));

  const handleMoreOptions = () => {
    close();
    navigator.share({ title, url }).catch(() => {
      // Closing the share sheet is not an error
    });
  };

  const handleKeyDown = e => {
    if (e.key === 'Escape' && isOpen) {
      e.stopPropagation();
      close({ returnFocus: true });
    }
  };

  const handleBlur = e => {
    // Tabbing out of the menu closes it
    if (rootRef.current && e.relatedTarget && !rootRef.current.contains(e.relatedTarget)) {
      setIsOpen(false);
    }
  };

  const shareData = { url, title };
  const emailHref = `mailto:?subject=${enc(title)}&body=${enc(`${title}\n${url}`)}`;
  const isCopied = status === 'copied';

  return (
    <div
      ref={rootRef}
      className={classNames(css.root, className)}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    >
      <button
        ref={buttonRef}
        type="button"
        className={css.button}
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen(open => !open)}
      >
        <IconShareNodes />
        <FormattedMessage id="ListingPage.jdm.share" />
      </button>

      <div id={menuId} className={css.panel} hidden={!isOpen}>
        <p className={css.panelTitle}>
          <FormattedMessage id="ListingPage.jdm.share" />
        </p>

        <ul className={css.networks}>
          {NETWORKS.map(network => (
            <li key={network.key}>
              <a
                className={css.network}
                href={network.href(shareData)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => close()}
              >
                <span className={css.networkIcon}>
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d={network.path} fill="currentColor" />
                  </svg>
                </span>
                <span className={css.networkLabel}>{network.label}</span>
              </a>
            </li>
          ))}
        </ul>

        <ul className={css.actions}>
          <li>
            <a className={css.action} href={emailHref} onClick={() => close()}>
              <IconMail />
              <FormattedMessage id="ListingPage.jdm.shareEmail" />
            </a>
          </li>
          <li>
            <button type="button" className={css.action} onClick={handleCopy}>
              {isCopied ? <IconCheck /> : <IconLink />}
              <FormattedMessage
                id={isCopied ? 'ListingPage.jdm.linkCopied' : 'ListingPage.jdm.copyLink'}
              />
            </button>
          </li>
          {hasShareSheet ? (
            <li>
              <button type="button" className={css.action} onClick={handleMoreOptions}>
                <IconMore />
                <FormattedMessage id="ListingPage.jdm.shareMoreOptions" />
              </button>
            </li>
          ) : null}
        </ul>

        <p role="status" className={status === 'failed' ? css.error : css.visuallyHidden}>
          {isCopied ? <FormattedMessage id="ListingPage.jdm.linkCopied" /> : null}
          {status === 'failed' ? <FormattedMessage id="ListingPage.jdm.copyFailed" /> : null}
        </p>
      </div>
    </div>
  );
};

export default ShareListingButton;
