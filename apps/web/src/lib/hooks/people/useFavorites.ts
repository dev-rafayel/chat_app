import { useUserIdSet } from './useUserIdSet';
import { FAVORITES_API } from './constants';

// Your favorite people
export function useFavorites(token: string | null) {
  const { ids, set } = useUserIdSet(token, FAVORITES_API);
  return {
    ids,
    toggle: (userId: string) => set(userId, !ids.has(userId)), // the star
    remove: (userId: string) => set(userId, false), // the Remove button
  };
}
