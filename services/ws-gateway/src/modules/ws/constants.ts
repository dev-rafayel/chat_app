import type { PresenceStatus } from '@chat/shared';

export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const SHUTDOWN_TIMEOUT_MS = 5_000;
export const TICKET_TTL_MS = 30_000;
export const PRESENCE_TTL_MS = 90_000;
export const PRESENCE_REFRESH_MS = 30_000;
// last tab closed: wait this long before "offline", so a reload (close +
// reconnect) doesn't show "last seen just now" for a moment
export const OFFLINE_GRACE_MS = 5_000;
// close code sent when the user's account was deleted (4000-4999: ours)
export const ACCOUNT_DELETED_CLOSE_CODE = 4003;

// typing: a socket may send "typing" at most once per this long (anti-spam)
export const TYPING_MIN_INTERVAL_MS = 1_000;

// sent for a user who is offline with no "last seen" to show (or hidden)
export const OFFLINE: PresenceStatus = { online: false, lastSeenAt: null };
