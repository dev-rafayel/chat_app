// Constants used only by the conversation components

// @mention suggestions shown at once above the message input
export const MENTION_SUGGESTIONS_MAX = 6;

// Search in one chat. Must match SEARCH_QUERY_MAX in
// services/chat/src/modules/messages/messages.constants.ts
export const MESSAGE_SEARCH_QUERY_MAX = 100;

// Block
export const BLOCK_CONFIRM_TEXT =
  "Block this person? They can't message you, and you won't see each other online or typing.";

export const BLOCKED_BAR_TEXT = 'You blocked this person.';

// under a message the server refused (403): doesn't say who blocked whom
export const MESSAGE_REJECTED_TEXT = "Can't be sent";

// Emoji picker panel. Its height also decides if a popover opens up or down.
export const PICKER_HEIGHT = 460;

// the skin tone bar: 6 buttons of 32px + padding (to keep it inside the panel)
export const TONE_BAR_WIDTH = 6 * 32 + 8;

export const TONE_BAR_HEIGHT = 32 + 8;

// fake bubbles, oldest first: whose side (mine = right) and how wide/tall.
// Fixed, so they look like a conversation and don't change on re-render
export const MESSAGE_SKELETON_BUBBLES = [
  { mine: false, size: 'h-9 w-40' },
  { mine: true, size: 'h-9 w-28' },
  { mine: true, size: 'h-14 w-60' },
  { mine: false, size: 'h-9 w-48' },
  { mine: false, size: 'h-9 w-32' },
  { mine: true, size: 'h-9 w-56' },
  { mine: false, size: 'h-14 w-64' },
  { mine: false, size: 'h-9 w-20' },
  { mine: true, size: 'h-9 w-36' },
  { mine: false, size: 'h-9 w-52' },
  { mine: true, size: 'h-9 w-24' },
  { mine: true, size: 'h-9 w-40' },
] as const;

// instead of the composer, in a 1:1 chat whose other person deleted their account
export const ACCOUNT_DELETED_BAR_TEXT = 'This account was deleted.';
