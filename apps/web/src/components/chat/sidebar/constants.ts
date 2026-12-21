// Constants used only by the sidebar components

// Prefetching a chat's messages before it's clicked (see prefetch in lib/stores/chat):
// how long the pointer must rest on a row first (sweeping across the list
// fetches nothing). How long a page stays usable: PREFETCH_TTL_MS in
// lib/stores/constants.ts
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

// the chat menu's "are you sure?" dialogs: [title, text, button]
export const CHAT_CONFIRM_TEXTS = {
  block: (name: string) => [
    `Block ${name}?`,
    "This person won't be able to message or call you. They won't know you blocked them.",
    'Block',
  ],
  delete: (name: string) => [
    'Delete chat?',
    `The action can't be undone`,
    'Delete',
  ],
  leave: () => ['Leave group?', "You won't get its messages anymore.", 'Leave'],
  deleteRemoved: () => ['Delete chat?', `The action can't be undone`, 'Delete'],
} as const satisfies Record<
  string,
  (name: string) => readonly [string, string, string]
>;

// New chat: how many of your latest chats "Recent" shows
export const NEW_CHAT_RECENT_COUNT = 5;

// the list's select mode: its Delete dialog [title, text, button]. Groups
// you're still in are left (the only way out of your list)
export const DELETE_CHATS_TEXTS = (count: number, groupsToLeave: number) =>
  [
    count === 1 ? 'Delete chat?' : `Delete ${count} chats?`,
    groupsToLeave === 0
      ? "The action can't be undone"
      : `The action can't be undone. You'll also leave ${
          groupsToLeave === 1 ? 'the group' : `${groupsToLeave} groups`
        }.`,
    'Delete',
  ] as const;

export const SELECTED_CHATS_TEXT = (count: number) =>
  count === 0 ? 'Select chats' : `${count} selected`;
