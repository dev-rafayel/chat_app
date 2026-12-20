// Account activation. Must match ACTIVATION_RESEND_COOLDOWN_MS and
// ACCOUNT_NOT_ACTIVATED_CODE in services/auth/src/modules/auth/constants.ts
export const ACTIVATION_RESEND_SECONDS = 60; // wait between "resend email" clicks
export const ACCOUNT_NOT_ACTIVATED_CODE = 'ACCOUNT_NOT_ACTIVATED';

// Avatar circle: sm = the chat header and Activity, md = a chat row and the
// row in Settings, lg = the profile panel
export const AVATAR_SIZE_CLASSES = {
  sm: 'size-10 text-base',
  md: 'size-[54px] text-xl',
  lg: 'size-28 text-5xl',
} as const;

export const REMOVED_BAR_TEXT = 'You were removed from this group';
// instead of the composer, for members of a group where only admins write
export const ADMINS_ONLY_BAR_TEXT = 'Only admins can send messages';
export const DELETE_REMOVED_GROUP_CONFIRM_TEXT =
  'Delete this chat? It will be gone from your list.';
// "Delete chat" in a direct chat: only for you
export const DELETE_CHAT_CONFIRM_TEXT =
  'Delete this chat? Its messages will be gone for you; the other person still has them.';

// A person's page (not built yet: the members list already links to it)
export function userPagePath(userId: string) {
  return `/users/${userId}`;
}

// The chat list when nothing is shown: a search finds nothing, a chip
// has no chats, or there are no chats at all
export const EMPTY_CHATS_TEXT = {
  search: 'No matching chats',
  unread: 'No unread chats',
  favorites: 'No favorites yet. Open a chat and tap ☆ to add someone.',
  all: 'No chats yet',
} as const;

// a deleted account: its name, and its texts (bubble, quote, chat list, pin)
export const DELETED_ACCOUNT_TEXT = 'Deleted account';
export const MESSAGE_UNAVAILABLE_TEXT = 'Message unavailable';
