// how often the relay looks for unsent events
export const RELAY_INTERVAL_MS = 500;

// cleanup: how often it runs, and how long sent rows are kept (for debugging)
export const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
export const KEEP_SENT_MS = 24 * 60 * 60 * 1000; // 1 day
