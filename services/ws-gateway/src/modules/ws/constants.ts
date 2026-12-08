export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const SHUTDOWN_TIMEOUT_MS = 5_000;
export const TICKET_TTL_MS = 30_000;
export const PRESENCE_TTL_MS = 90_000;
export const PRESENCE_REFRESH_MS = 30_000;

// gateways tell each other "this user's online status may have changed"
export const PRESENCE_CHANNEL = 'ws:presence';

// typing: a socket may send "typing" at most once per this long (anti-spam)
export const TYPING_MIN_INTERVAL_MS = 1_000;
