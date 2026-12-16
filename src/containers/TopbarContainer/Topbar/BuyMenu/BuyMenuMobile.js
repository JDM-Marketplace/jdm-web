import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import classNames from 'classnames';

import { useConfiguration } from '../../../../context/configurationContext';
import { useIntl } from '../../../../util/reactIntl';

import { getBuyMenuGroups } from './buyMenuGroups';
import css from './BuyMenu.module.css';

/**
 * "Buy" in the mobile menu: expands in place to JDM Cars, JDM Parts and By State, each expanding
 * to its makes, part makes or states. Native <details> elements, so it works with the keyboard
 * and screen readers without extra code.
 *
 * @component
 * @param {Object} props
 * @param {string} props.text the link text from Console ("Buy")
 * @param {string} props.href where Buy goes (/s/): "All listings" at the top
 * @param {string} [props.className] mobile menu item styles
 * @returns {JSX.Element}
 */
const BuyMenuMobile = props => {
  const { text, href, className } = props;
  const intl = useIntl();
  const config = useConfiguration();
  const byStateLabel = intl.formatMessage({ id: 'TopbarBuyMenu.byState' });
  const groups = useMemo(() => getBuyMenuGroups(config, byStateLabel), [config, byStateLabel]);

  return (
    <li className={classNames(className, css.mobileRoot)}>
      <details className={css.mobileDetails}>
        <summary className={css.mobileSummary}>{text}</summary>
        <ul className={css.mobileGroups}>
          <li>
            <Link to={href} className={css.mobileAllLink}>
              {intl.formatMessage({ id: 'TopbarBuyMenu.allListings' })}
            </Link>
          </li>
          {groups.map(group => (
            <li key={group.id}>
              <details className={css.mobileDetails}>
                <summary className={css.mobileGroupSummary}>{group.label}</summary>
                <ul className={css.mobileItems}>
                  {group.href ? (
                    <li>
                      <Link to={group.href} className={css.mobileItemLink}>
                        {intl.formatMessage({ id: 'TopbarBuyMenu.all' }, { name: group.label })}
                      </Link>
                    </li>
                  ) : null}
                  {group.items.map(item => (
                    <li key={item.id}>
                      <Link to={item.href} className={css.mobileItemLink}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
};

export default BuyMenuMobile;
