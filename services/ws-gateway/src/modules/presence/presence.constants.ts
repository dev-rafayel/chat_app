import type { PresenceStatus } from '@chat/shared';

export const PRESENCE_TTL_MS = 90_000;
export const PRESENCE_REFRESH_MS = 30_000;
// last tab closed: wait this long before "offline", so a reload (close +
// reconnect) doesn't show "last seen just now" for a moment
export const OFFLINE_GRACE_MS = 5_000;

// sent for a user who is offline with no "last seen" to show (or hidden)
export const OFFLINE: PresenceStatus = { online: false, lastSeenAt: null };
