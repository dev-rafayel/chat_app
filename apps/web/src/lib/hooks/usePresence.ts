import { useCallback, useState } from 'react';

// what the server last said about each watched user
type Status = { online: boolean; lastSeenAt: string | null };

export function usePresence() {
  const [statuses, setStatuses] = useState<ReadonlyMap<string, Status>>(
    new Map(),
  );

  function isOnline(userId: string) {
    return statuses.get(userId)?.online ?? false;
  }

  // when they went offline (ISO), or null: online, unknown, or hidden
  function lastSeen(userId: string) {
    return statuses.get(userId)?.lastSeenAt ?? null;
  }

  function onPresence(
    userId: string,
    online: boolean,
    lastSeenAt: string | null,
  ) {
    setStatuses((prev) => {
      const old = prev.get(userId);
      if (old?.online === online && old.lastSeenAt === lastSeenAt) return prev;
      return new Map(prev).set(userId, { online, lastSeenAt });
    });
  }

  // socket gone: statuses are unknown, show nobody online until it's back.
  // useCallback: the same function every render, so the page's effect
  // can list it as a dependency without re-running on every render.
  const reset = useCallback(() => {
    setStatuses((prev) => (prev.size === 0 ? prev : new Map()));
  }, []);

  return { isOnline, lastSeen, onPresence, reset };
}
