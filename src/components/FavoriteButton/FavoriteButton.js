import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useLocation } from 'react-router-dom';
import classNames from 'classnames';

import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { pathByRouteName } from '../../util/routes';
import {
  FAVORITES_LIMIT,
  isFavoriteSelector,
  setPendingFavorite,
  updateFavorite,
} from '../../ducks/favorites.duck';

import css from './FavoriteButton.module.css';

const IconHeart = ({ filled }) => (
  <svg
    className={css.icon}
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);

/**
 * Heart that saves a listing to the current user's favourites (client feedback: "heart
 * favourite ... like Airbnb"). Logged-out visitors go to log in and the listing is saved when
 * they come back (see PendingFavoriteSaver).
 *
 * @component
 * @param {Object} props
 * @param {string} props.listingId listing uuid
 * @param {string} props.listingTitle for the card button's label
 * @param {'pill'|'icon'} [props.variant] pill with "Save" (listing page) or a round icon (cards)
 * @param {string} [props.className]
 * @returns {JSX.Element}
 */
const FavoriteButton = props => {
  const { listingId, listingTitle, variant = 'pill', className } = props;
  const intl = useIntl();
  const dispatch = useDispatch();
  const history = useHistory();
  const location = useLocation();
  const routeConfiguration = useRouteConfiguration();
  const currentUser = useSelector(state => state.user?.currentUser);
  const isFavorite = useSelector(state => isFavoriteSelector(state, listingId));
  const error = useSelector(state =>
    state.favorites?.error?.listingId === listingId ? state.favorites.error : null
  );

  const handleClick = e => {
    e.preventDefault();
    e.stopPropagation();
    if (!currentUser?.id) {
      setPendingFavorite(listingId);
      const from = `${location.pathname}${location.search}${location.hash}`;
      history.push(pathByRouteName('LoginPage', routeConfiguration), { from });
      return;
    }
    dispatch(updateFavorite(listingId, !isFavorite));
  };

  const isIcon = variant === 'icon';
  const iconLabel = intl.formatMessage(
    { id: isFavorite ? 'FavoriteButton.remove' : 'FavoriteButton.add' },
    { title: listingTitle }
  );
  const errorMessage = error
    ? intl.formatMessage(
        { id: error.limitReached ? 'FavoriteButton.limitReached' : 'FavoriteButton.failed' },
        { limit: FAVORITES_LIMIT }
      )
    : null;

  return (
    <span className={classNames(css.root, className)}>
      <button
        type="button"
        className={classNames(isIcon ? css.iconButton : css.pill, {
          [css.active]: isFavorite,
        })}
        onClick={handleClick}
        aria-label={isIcon ? iconLabel : undefined}
        title={isIcon ? iconLabel : undefined}
      >
        <IconHeart filled={isFavorite} />
        {isIcon ? null : (
          <FormattedMessage id={isFavorite ? 'FavoriteButton.saved' : 'FavoriteButton.save'} />
        )}
      </button>
      <span role="status" className={errorMessage ? css.error : css.visuallyHidden}>
        {errorMessage}
      </span>
    </span>
  );
};

export default FavoriteButton;
