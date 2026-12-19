import { addFavorite, getFavorites, removeFavorite } from '../../api';
import { useUserIdSet } from './useUserIdSet';

// module-level: the same object every render (the load effect depends on it)
const FAVORITES_API = {
  name: 'favorites',
  load: getFavorites,
  add: addFavorite,
  remove: removeFavorite,
};

// Your favorite people
export function useFavorites(token: string | null) {
  const { ids, set } = useUserIdSet(token, FAVORITES_API);
  return {
    ids,
    toggle: (userId: string) => set(userId, !ids.has(userId)), // the star
    remove: (userId: string) => set(userId, false), // the Remove button
  };
}
