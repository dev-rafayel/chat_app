// Constants used only by lib/hooks/conversation

// Typing indicator. Must match TYPING_SEND_EVERY_MS / TYPING_SHOW_MS in
// packages/shared/src/ws/constants.ts (copied: the web app imports only
// types from @chat/shared).
export const TYPING_SEND_EVERY_MS = 3_000; // send "typing" at most this often

export const TYPING_SHOW_MS = 5_000; // hide "typing…" after this long without a new one

// wait this long after the last key before asking the server
export const MESSAGE_SEARCH_DEBOUNCE_MS = 300;

// Prefetching a chat's messages before it's clicked (see useChat.prefetch):
// how long a fetched page stays usable, and how many are kept. The hover
// delay is PREFETCH_HOVER_MS in components/chat/sidebar/constants.ts
export const PREFETCH_TTL_MS = 30_000;

export const PREFETCH_CACHE_MAX = 30;
