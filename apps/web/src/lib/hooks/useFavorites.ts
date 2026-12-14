import { useEffect, useRef, useState } from 'react';
import { addFavorite, getFavorites, removeFavorite } from '../api';
import { errorContext, logger } from '../logger';

// Your favorite people, as a Set of user ids: "is X a favorite?" is
// ids.has(x), no search through a list.
export function useFavorites(token: string | null) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());

  // load once per login
  useEffect(() => {
    if (!token) return;
    getFavorites(token)
      .then(({ userIds }) => setIds(new Set(userIds)))
      .catch((err) => logger.warn('favorites failed', errorContext(err)));
  }, [token]);

  // users whose request is still running. A ref, not state: changing it
  // doesn't need a re-render, and a 2nd click sees it at once.
  const pendingRef = useRef(new Set<string>());

  // Make userId a favorite (true) or not (false). The screen changes at once
  // (optimistic); if the request fails, it changes back. Calls while a
  // request for the same user is running are ignored: two requests in
  // flight can reach the server in either order, and the DB could end up
  // opposite to the screen.
  async function setFavorite(userId: string, favorite: boolean) {
    if (!token || pendingRef.current.has(userId)) return;
    if (ids.has(userId) === favorite) return; // already like that
    pendingRef.current.add(userId);
    setIds((prev) => withOrWithout(prev, userId, favorite));

    try {
      if (favorite) await addFavorite(token, userId);
      else await removeFavorite(token, userId);
    } catch (err) {
      logger.warn('favorite change failed', errorContext(err));
      setIds((prev) => withOrWithout(prev, userId, !favorite));
    } finally {
      pendingRef.current.delete(userId);
    }
  }

  return {
    ids,
    toggle: (userId: string) => setFavorite(userId, !ids.has(userId)), // the star
    remove: (userId: string) => setFavorite(userId, false), // the Remove button
  };
}

// a new Set (React only re-renders when the state is a new object)
function withOrWithout(set: ReadonlySet<string>, id: string, add: boolean) {
  const next = new Set(set);
  if (add) next.add(id);
  else next.delete(id);
  return next;
}
