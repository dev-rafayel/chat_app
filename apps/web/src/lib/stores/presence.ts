import { create } from 'zustand';
import type { PresenceStatus } from '@chat/shared';

// Who is online, and when the others were last seen (presence.update
// events for the people the page watches)
export const usePresenceStore = create(() => ({
  statuses: new Map() as ReadonlyMap<string, PresenceStatus>,
}));
const set = usePresenceStore.setState;

export function onPresence(
  userId: string,
  online: boolean,
  lastSeenAt: string | null,
) {
  set((s) => {
    const old = s.statuses.get(userId);
    if (old?.online === online && old.lastSeenAt === lastSeenAt) return s;
    return {
      statuses: new Map(s.statuses).set(userId, { online, lastSeenAt }),
    };
  });
}

// socket gone: statuses are unknown, show nobody online until it's back
export const resetPresence = () =>
  set((s) => (s.statuses.size === 0 ? s : { statuses: new Map() }));

// for components: isOnline / lastSeen, re-rendering when statuses change
export function usePresence() {
  const statuses = usePresenceStore((s) => s.statuses);
  return {
    isOnline: (userId: string) => statuses.get(userId)?.online ?? false,
    // when they went offline (ISO), or null: online, unknown, or hidden
    lastSeen: (userId: string) => statuses.get(userId)?.lastSeenAt ?? null,
  };
}
