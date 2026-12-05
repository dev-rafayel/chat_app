export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const SHUTDOWN_TIMEOUT_MS = 5_000;
export const TICKET_TTL_MS = 30_000;
export const DELIVER_CHANNEL = 'ws:deliver';
export const PRESENCE_TTL_MS = 90_000;
export const PRESENCE_REFRESH_MS = 30_000;
export const CLOSE_CODES = {
  GOING_AWAY: 1001,
} as const;
