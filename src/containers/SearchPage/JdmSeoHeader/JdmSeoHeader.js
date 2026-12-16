import React from 'react';
import classNames from 'classnames';
import { Link } from 'react-router-dom';

import { useIntl } from '../../../util/reactIntl';

import css from './JdmSeoHeader.module.css';

/**
 * Breadcrumbs and page heading of an SEO search page ("Home > JDM Cars > Nissan > Silvia").
 * The listing page uses it too, with the listing title as the heading and the last crumb.
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className]
 * @param {string} [props.headingClassName] extends the h1 styles
 * @param {string} props.heading e.g. "Nissan Silvia for sale in Australia"
 * @param {Array<{ label: string, path: string }>} props.breadcrumbs the last one is this page
 * @param {ReactNode} [props.actions] next to the heading (listing page: Share)
 * @param {ReactNode} [props.subheading] under the heading (listing page: date listed)
 * @returns {JSX.Element}
 */
const JdmSeoHeader = props => {
  const { className, headingClassName, heading, breadcrumbs = [], actions, subheading } = props;
  const intl = useIntl();
  const lastIndex = breadcrumbs.length - 1;

  return (
    <header className={classNames(css.root, className)}>
      <nav aria-label={intl.formatMessage({ id: 'JdmSeo.breadcrumbAriaLabel' })}>
        <ol className={css.breadcrumbs}>
          {breadcrumbs.map((crumb, index) => (
            <li key={crumb.path} className={css.crumb}>
              {index === lastIndex ? (
                <span className={css.crumbCurrent} aria-current="page">
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.path} className={css.crumbLink}>
                  {crumb.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {actions ? (
        <div className={css.headingRow}>
          <h1 className={classNames(css.heading, headingClassName)}>{heading}</h1>
          <div className={css.actions}>{actions}</div>
        </div>
      ) : (
        <h1 className={classNames(css.heading, headingClassName)}>{heading}</h1>
      )}
      {subheading}
    </header>
  );
};

export default JdmSeoHeader;
