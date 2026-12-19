// Constants used only by the sidebar components

// Prefetching a chat's messages before it's clicked (see useChat.prefetch):
// how long the pointer must rest on a row first (sweeping across the list
// fetches nothing). How long a page stays usable: PREFETCH_TTL_MS in
// lib/hooks/conversation/constants.ts
export const PREFETCH_HOVER_MS = 100;

// Chips above the chat list, in this order
export const CHAT_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'favorites', label: 'Favorites' },
] as const;

// name / preview widths of the fake rows: fixed, so they don't change on
// every render (and look like different chats, not a grid)
export const CHAT_LIST_SKELETON_ROWS = [
  ['w-28', 'w-40'],
  ['w-20', 'w-32'],
  ['w-32', 'w-44'],
  ['w-24', 'w-28'],
  ['w-28', 'w-36'],
  ['w-16', 'w-40'],
  ['w-24', 'w-44'],
  ['w-32', 'w-28'],
  ['w-20', 'w-36'],
  ['w-28', 'w-32'],
  ['w-24', 'w-40'],
  ['w-16', 'w-28'],
] as const;
