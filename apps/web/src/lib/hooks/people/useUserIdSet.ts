import { useEffect, useRef, useState } from 'react';
import { errorContext, logger } from '../../logger';

// the server calls behind one list of user ids (favorites, blocks)
type UserIdSetApi = {
  name: string; // for the logs
  load: (token: string) => Promise<{ userIds: string[] }>;
  add: (token: string, userId: string) => Promise<void>;
  remove: (token: string, userId: string) => Promise<void>;
};

// A list of user ids saved on the server, as a Set: "is X in it?" is
// ids.has(x), no search through a list.
export function useUserIdSet(token: string | null, server: UserIdSetApi) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const { name, load, add, remove } = server;

  // load once per login
  useEffect(() => {
    if (!token) return;
    load(token)
      .then(({ userIds }) => setIds(new Set(userIds)))
      .catch((err) => logger.warn(`${name} failed`, errorContext(err)));
  }, [token, load, name]);

  // users whose request is still running. A ref, not state: changing it
  // doesn't need a re-render, and a 2nd click sees it at once.
  const pendingRef = useRef(new Set<string>());

  // Put userId in the list (true) or take it out (false). The screen changes
  // at once (optimistic); if the request fails, it changes back. Calls while
  // a request for the same user is running are ignored: two requests in
  // flight can reach the server in either order, and the DB could end up
  // opposite to the screen.
  async function set(userId: string, inList: boolean) {
    if (!token || pendingRef.current.has(userId)) return;
    if (ids.has(userId) === inList) return; // already like that
    pendingRef.current.add(userId);
    setIds((prev) => withOrWithout(prev, userId, inList));

    try {
      if (inList) await add(token, userId);
      else await remove(token, userId);
    } catch (err) {
      logger.warn(`${name} change failed`, errorContext(err));
      setIds((prev) => withOrWithout(prev, userId, !inList));
    } finally {
      pendingRef.current.delete(userId);
    }
  }

  return { ids, set };
}

// a new Set (React only re-renders when the state is a new object)
function withOrWithout(set: ReadonlySet<string>, id: string, add: boolean) {
  const next = new Set(set);
  if (add) next.add(id);
  else next.delete(id);
  return next;
}
