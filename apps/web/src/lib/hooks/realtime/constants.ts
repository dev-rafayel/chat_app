// Constants used only by lib/hooks/realtime

export const FIRST_RETRY_MS = 1_000;

export const MAX_RETRY_MS = 30_000;

// The gateway closes with this code when your account was deleted: don't
// reconnect. Must match WS_CLOSE_CODES.ACCOUNT_DELETED in @chat/shared
// (copied: a value import would bundle the whole package)
export const WS_ACCOUNT_DELETED_CODE = 4003;
