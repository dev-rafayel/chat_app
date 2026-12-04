export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const HEARTBEAT_INTERVAL_MS = 30_000;
export const SHUTDOWN_TIMEOUT_MS = 5_000;
export const TICKET_TTL_MS = 30_000;
export const TICKET_CLEANUP_INTERVAL_MS = 60_000;
export const CLOSE_CODES = {
  GOING_AWAY: 1001,
  POLICY_VIOLATION: 1008,
} as const;
