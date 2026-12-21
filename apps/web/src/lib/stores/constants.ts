// Constants used only by lib/stores
import {
  addFavorite,
  blockUser,
  getBlocks,
  getFavorites,
  removeFavorite,
  unblockUser,
} from '@/lib/api';
import type { UserIdSetApi } from './types';

export const FAVORITES_API: UserIdSetApi = {
  name: 'favorites',
  load: getFavorites,
  add: addFavorite,
  remove: removeFavorite,
};

export const BLOCKS_API: UserIdSetApi = {
  name: 'blocks',
  load: getBlocks,
  add: blockUser,
  remove: unblockUser,
};

// Typing indicator. Must match TYPING_SEND_EVERY_MS / TYPING_SHOW_MS in
// packages/shared/src/ws/constants.ts (copied: the web app imports only
// types from @chat/shared)
export const TYPING_SEND_EVERY_MS = 3_000; // send "typing" at most this often
export const TYPING_SHOW_MS = 5_000; // hide "typing…" after this long without a new one

// Prefetching a chat's messages before it's clicked (see prefetch in
// chat.ts): how long a fetched page stays usable, and how many are kept.
// The hover delay is PREFETCH_HOVER_MS in components/chat/sidebar/constants.ts
export const PREFETCH_TTL_MS = 30_000;
export const PREFETCH_CACHE_MAX = 30;
// Chats you opened and left: their messages stay in memory (until the page
// is closed or you log out), so reopening one shows them at once. At most
// this many, the least recently left is dropped first
export const RECENT_CHATS_MAX = 10;

// GET /auth/users/by-ids takes at most this many ids per request
export const USERS_PER_REQUEST = 100;
