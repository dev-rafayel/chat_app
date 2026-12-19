// if Kafka isn't up when the consumer starts, try again after this long
export const RETRY_START_MS = 5_000;

// GET /notifications page size (?limit=)
export const NOTIFICATIONS_PAGE_DEFAULT = 20;
export const NOTIFICATIONS_PAGE_MAX = 50;

// retention: how often old notifications are deleted, and how old is "old"
const DAY_MS = 24 * 60 * 60 * 1000;
export const RETENTION_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
export const KEEP_READ_MS = 30 * DAY_MS; // read ones: 30 days after reading
export const KEEP_ANY_MS = 90 * DAY_MS; // all (also unread): 90 days

// a list cursor: "<created_at ISO>_<uuid>" (see toCursor in notifications.cursor.ts)
export const CURSOR_PATTERN = /^(.+)_([0-9a-f-]{36})$/;
