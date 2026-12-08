// how close to the top (px) counts as "scrolled up far enough to load more"
export const LOAD_OLDER_AT = 120;
export const FIRST_RETRY_MS = 1_000;
export const MAX_RETRY_MS = 30_000;

// Typing indicator. Must match TYPING_SEND_EVERY_MS / TYPING_SHOW_MS in
// packages/shared/src/ws/constants.ts (copied: the web app imports only
// types from @chat/shared).
export const TYPING_SEND_EVERY_MS = 3_000; // send "typing" at most this often
export const TYPING_SHOW_MS = 5_000; // hide "typing…" after this long without a new one
