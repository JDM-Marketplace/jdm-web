import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { takePendingFavorite, updateFavorite } from '../../ducks/favorites.duck';

/**
 * Saves the listing a logged-out visitor tapped the heart on, once they have logged in.
 * Mounted once in the top bar, so it works on whichever page they come back to.
 *
 * @returns {null}
 */
const PendingFavoriteSaver = () => {
  const dispatch = useDispatch();
  const currentUserId = useSelector(state => state.user?.currentUser?.id?.uuid);

  useEffect(() => {
    if (!currentUserId) {
      return;
    }
    const listingId = takePendingFavorite();
    if (listingId) {
      dispatch(updateFavorite(listingId, true));
    }
  }, [currentUserId, dispatch]);

  return null;
};

export default PendingFavoriteSaver;
