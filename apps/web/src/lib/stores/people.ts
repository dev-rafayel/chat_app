import { create } from 'zustand';
import { getAccessToken } from '@/lib/session';
import { errorContext, logger } from '@/lib/logger';
import { BLOCKS_API, FAVORITES_API } from './constants';
import type { UserIdSetApi } from './types';

// A list of user ids saved on the server, as a Set: "is X in it?" is
// ids.has(x). Changes show at once (optimistic) and change back if the
// request fails. A second change for the same user while one is running is
// ignored: two requests in flight can reach the server in either order, and
// the DB could end up opposite to the screen
function userIdSet({ name, load, add, remove }: UserIdSetApi) {
  const store = create(() => ({ ids: new Set() as ReadonlySet<string> }));
  const pending = new Set<string>(); // users whose request is running

  const put = (userId: string, inList: boolean) =>
    store.setState((s) => {
      const ids = new Set(s.ids);
      if (inList) ids.add(userId);
      else ids.delete(userId);
      return { ids };
    });

  // put userId in the list (true) or take it out (false)
  async function change(userId: string, inList: boolean) {
    const token = getAccessToken();
    if (!token || pending.has(userId)) return;
    if (store.getState().ids.has(userId) === inList) return; // already like that
    pending.add(userId);
    put(userId, inList);
    try {
      if (inList) await add(token, userId);
      else await remove(token, userId);
    } catch (err) {
      logger.warn(`${name} change failed`, errorContext(err));
      put(userId, !inList);
    } finally {
      pending.delete(userId);
    }
  }

  return {
    useIds: () => store((s) => s.ids), // for components (re-renders)
    has: (userId: string) => store.getState().ids.has(userId),
    async load(token: string) {
      try {
        const { userIds } = await load(token);
        store.setState({ ids: new Set(userIds) });
      } catch (err) {
        logger.warn(`${name} failed`, errorContext(err));
      }
    },
    change,
    toggle: (userId: string) =>
      change(userId, !store.getState().ids.has(userId)),
    reset() {
      pending.clear();
      store.setState({ ids: new Set() });
    },
  };
}

// your favorite people (the star; Settings → Favorites)
export const favorites = userIdSet(FAVORITES_API);
// people you blocked. The server enforces it (no messages, no online
// status, no typing between you); this only shows it
export const blocks = userIdSet(BLOCKS_API);
