import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames';

import { useConfiguration } from '../../../../context/configurationContext';
import { useIntl } from '../../../../util/reactIntl';
import { IconArrowHead } from '../../../../components';

import { getBuyMenuGroups } from './buyMenuGroups';
import css from './BuyMenu.module.css';

const CLOSE_DELAY_MS = 150;

/**
 * "Buy" in the desktop top bar: a link to all listings (/s/, Miro URL pathing) with a dropdown of
 * JDM Cars, JDM Parts and By State, each with a submenu of makes, part makes or states (Miro
 * "Drop Down Menu for Buy"). Hovering opens the dropdown; the arrow button next to the link opens
 * it for keyboard and touch (a disclosure). Esc or clicking outside closes it, and the submenus
 * open on hover or when a row has focus.
 *
 * @component
 * @param {Object} props
 * @param {string} props.text the link text from Console ("Buy")
 * @param {string} props.href where the link goes (/s/)
 * @param {string} [props.className] top bar link styles
 * @param {string} [props.labelClassName] top bar link label styles
 * @returns {JSX.Element}
 */
const BuyMenuDesktop = props => {
  const { text, href, className, labelClassName } = props;
  const intl = useIntl();
  const config = useConfiguration();
  const panelId = `buy-menu-${useId().replace(/:/g, '')}`;
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const closeTimer = useRef(null);
  const openedByHover = useRef(false);

  const byStateLabel = intl.formatMessage({ id: 'TopbarBuyMenu.byState' });
  const groups = useMemo(() => getBuyMenuGroups(config, byStateLabel), [config, byStateLabel]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handlePointerDown = e => {
      if (!rootRef.current?.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = e => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const handleMouseEnter = e => {
    window.clearTimeout(closeTimer.current);
    if (e.pointerType !== 'touch' && !isOpen) {
      openedByHover.current = true;
      setIsOpen(true);
    }
  };
  const handleMouseLeave = () => {
    closeTimer.current = window.setTimeout(() => setIsOpen(false), CLOSE_DELAY_MS);
  };
  // A click right after the hover opened the menu keeps it open
  const handleClick = () => {
    // Read the flag now: the state updater runs later, after it's reset
    const keepOpen = openedByHover.current;
    openedByHover.current = false;
    setIsOpen(open => keepOpen || !open);
  };
  const handleBlur = e => {
    if (!rootRef.current?.contains(e.relatedTarget)) {
      setIsOpen(false);
    }
  };
  const close = () => setIsOpen(false);
  // Down arrow on the link or the arrow button opens the menu and moves to its first row
  const openWithArrowDown = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      window.requestAnimationFrame(() => rootRef.current?.querySelector('[data-buy-row]')?.focus());
    }
  };

  // Arrow keys: up / down between the rows (or the items of the open submenu),
  // right into a row's submenu, left back to its row
  const handlePanelKeyDown = e => {
    const active = document.activeElement;
    const inSubmenu = !!active?.closest('[data-buy-submenu]');
    const group = active?.closest('[data-buy-group]');
    if (!group) {
      return;
    }
    const focusables = list => [...list].filter(el => el.offsetParent !== null);
    const move = (items, current, step) => {
      const index = items.indexOf(current);
      const next = items[(index + step + items.length) % items.length];
      next?.focus();
    };
    const rows = focusables(rootRef.current.querySelectorAll('[data-buy-row]'));
    const submenuLinks = focusables(group.querySelectorAll('[data-buy-submenu] a'));
    const handlers = {
      ArrowDown: () => (inSubmenu ? move(submenuLinks, active, 1) : move(rows, active, 1)),
      ArrowUp: () => (inSubmenu ? move(submenuLinks, active, -1) : move(rows, active, -1)),
      ArrowRight: () => !inSubmenu && submenuLinks[0]?.focus(),
      ArrowLeft: () => inSubmenu && group.querySelector('[data-buy-row]')?.focus(),
    };
    if (handlers[e.key]) {
      e.preventDefault();
      handlers[e.key]();
    }
  };

  return (
    <div
      ref={rootRef}
      className={css.root}
      onPointerEnter={handleMouseEnter}
      onPointerLeave={handleMouseLeave}
      onBlur={handleBlur}
    >
      <div className={classNames(className, css.trigger)}>
        <Link to={href} className={css.buyLink} onClick={close} onKeyDown={openWithArrowDown}>
          <span className={labelClassName}>{text}</span>
        </Link>
        <button
          ref={buttonRef}
          type="button"
          className={css.button}
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-label={intl.formatMessage({ id: 'TopbarBuyMenu.toggle' }, { name: text })}
          onClick={handleClick}
          onKeyDown={openWithArrowDown}
        >
          <IconArrowHead
            direction="down"
            size="small"
            rootClassName={classNames(css.chevron, { [css.chevronOpen]: isOpen })}
          />
        </button>
      </div>

      {isOpen ? (
        <ul id={panelId} className={css.panel} onKeyDown={handlePanelKeyDown}>
          {groups.map(group => {
            const submenuId = `${panelId}-${group.id}`;
            const rowContent = (
              <>
                <span>{group.label}</span>
                <IconArrowHead direction="right" size="small" rootClassName={css.rowChevron} />
              </>
            );
            return (
              <li key={group.id} className={css.group} data-buy-group>
                {group.href ? (
                  <Link to={group.href} className={css.row} onClick={close} data-buy-row>
                    {rowContent}
                  </Link>
                ) : (
                  // "By State" has no page of its own: the row only opens its submenu
                  <button type="button" className={css.row} aria-controls={submenuId} data-buy-row>
                    {rowContent}
                  </button>
                )}
                <ul
                  id={submenuId}
                  className={css.submenu}
                  aria-label={group.label}
                  data-buy-submenu
                >
                  {group.items.map(item => (
                    <li key={item.id}>
                      <Link to={item.href} className={css.submenuLink} onClick={close}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
};

export default BuyMenuDesktop;
