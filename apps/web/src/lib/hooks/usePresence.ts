import { useCallback, useState } from 'react';

export function usePresence() {
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());

  function isOnline(userId: string) {
    return onlineIds.has(userId);
  }

  function onPresence(userId: string, online: boolean) {
    setOnlineIds((prev) => {
      if (online) {
        return prev.has(userId) ? prev : new Set(prev).add(userId);
      }
      if (!prev.has(userId)) return prev;
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  }

  // socket gone: statuses are unknown, show nobody online until it's back.
  // useCallback: the same function every render, so the page's effect
  // can list it as a dependency without re-running on every render.
  const reset = useCallback(() => {
    setOnlineIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  return { isOnline, onPresence, reset };
}
