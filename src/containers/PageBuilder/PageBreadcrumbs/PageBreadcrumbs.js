import React from 'react';
import classNames from 'classnames';
import { Link } from 'react-router-dom';

import { useIntl } from '../../../util/reactIntl';

import css from './PageBreadcrumbs.module.css';

/**
 * Breadcrumbs of a content page ("Home > Sell"), laid over the top of the page's first section
 * and lined up with its content column (Miro: every content page starts with breadcrumbs).
 *
 * @component
 * @param {Object} props
 * @param {Array<{ label: string, path: string }>} props.breadcrumbs the last one is this page
 * @param {boolean} [props.isDark] light text, for pages whose first section is dark (Sell)
 * @param {number} [props.contentWidth] width of the page's content column in px
 * @returns {JSX.Element}
 */
const PageBreadcrumbs = props => {
  const { breadcrumbs = [], isDark = false, contentWidth } = props;
  const intl = useIntl();
  const lastIndex = breadcrumbs.length - 1;
  const widthStyle = contentWidth ? { '--pageBreadcrumbsWidth': `${contentWidth}px` } : {};

  return (
    <nav
      className={classNames(css.root, { [css.dark]: isDark })}
      style={widthStyle}
      aria-label={intl.formatMessage({ id: 'JdmSeo.breadcrumbAriaLabel' })}
    >
      <ol className={css.list}>
        {breadcrumbs.map((crumb, index) => (
          <li key={crumb.path} className={css.crumb}>
            {index === lastIndex ? (
              <span className={css.current} aria-current="page">
                {crumb.label}
              </span>
            ) : (
              <Link to={crumb.path} className={css.link}>
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default PageBreadcrumbs;
