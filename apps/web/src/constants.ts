export const FIRST_RETRY_MS = 1_000;
export const MAX_RETRY_MS = 30_000;

// Typing indicator. Must match TYPING_SEND_EVERY_MS / TYPING_SHOW_MS in
// packages/shared/src/ws/constants.ts (copied: the web app imports only
// types from @chat/shared).
export const TYPING_SEND_EVERY_MS = 3_000; // send "typing" at most this often
export const TYPING_SHOW_MS = 5_000; // hide "typing…" after this long without a new one

// "Ann pinned “…”": how much of the pinned message the line quotes
export const PINNED_LINE_QUOTE_MAX = 40;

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

// Profile photo: cut to a square and shrunk in the browser before upload.
// Must stay under IMAGE_UPLOAD_MAX_BYTES (2 MB) in
// packages/shared/src/http/imageStore.ts
export const AVATAR_UPLOAD_PX = 512;
export const AVATAR_UPLOAD_QUALITY = 0.85;
// a bigger file isn't even opened (a phone photo is ~3-8 MB)
export const AVATAR_PICK_MAX_BYTES = 20 * 1024 * 1024;
export const AVATAR_PICK_TOO_BIG = 'Pick a photo under 20 MB';
export const AVATAR_PICK_UNREADABLE = "Couldn't read that image";
// wait this long after the last key before asking the server
export const MESSAGE_SEARCH_DEBOUNCE_MS = 300;

// "last seen today at 14:05": hours and minutes only
export const LAST_SEEN_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: '2-digit',
};

// Prefetching a chat's messages before it's clicked (see useChat.prefetch):
// how long a fetched page stays usable, and how many are kept. The hover
// delay is PREFETCH_HOVER_MS in components/chat/sidebar/constants.ts
export const PREFETCH_TTL_MS = 30_000;
export const PREFETCH_CACHE_MAX = 30;

export const REMOVED_BAR_TEXT = 'You were removed from this group';
export const DELETE_REMOVED_GROUP_CONFIRM_TEXT =
  'Delete this chat? It will be gone from your list.';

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

// the emoji picker's top row (reactions and the composer): the emoji you
// used last, newest first
export const RECENT_EMOJIS_MAX = 12;
export const RECENT_EMOJIS_KEY = 'recent-emojis'; // localStorage
// fills the row until you've used 12 of your own
export const DEFAULT_RECENT_EMOJIS = [
  '❤️',
  '😂',
  '😮',
  '😢',
  '😡',
  '👍',
  '🔥',
  '👏',
  '🙏',
  '😍',
  '🎉',
  '💯',
];

// light → dark (U+1F3FB … U+1F3FF)
export const TONE_MODIFIERS = [
  '\u{1F3FB}',
  '\u{1F3FC}',
  '\u{1F3FD}',
  '\u{1F3FE}',
  '\u{1F3FF}',
];

// Built with new RegExp, not /.../: the web build targets ES2017, where
// TypeScript refuses these regex features as literals.
export const ANY_TONE = new RegExp('\\p{Emoji_Modifier}', 'gu');
export const TONE_BASE = new RegExp('^\\p{Emoji_Modifier_Base}$', 'u');

// "is this one real emoji?" (the same check the server does). The `v` flag
// is newer (Safari 17, Chrome 112): without it, see the fallback below.
export const SINGLE_EMOJI = (() => {
  try {
    return new RegExp('^\\p{RGI_Emoji}$', 'v');
  } catch {
    return null;
  }
})();

// Emoji-only messages: up to this many emoji are shown without a bubble,
// bigger the fewer there are. More: a normal bubble.
export const MAX_EMOJI_ONLY = 30;
// The longest emoji is ~11 UTF-16 units (a family 👨‍👩‍👧‍👦): a longer text
// can't qualify, so it's skipped without checking each character
export const EMOJI_ONLY_MAX_LENGTH = MAX_EMOJI_ONLY * 12;
// Font size by how many emoji (index = count), like iMessage/WhatsApp:
// 1 is huge, then smaller with each one; 8 and more share the last size.
// Whole class names (not built from numbers) so Tailwind finds them.
export const EMOJI_ONLY_SIZES = [
  '',
  'text-[100px]',
  'text-[76px]',
  'text-[60px]',
  'text-[46px]',
  'text-[38px]',
  'text-[32px]',
  'text-[28px]',
  'text-[22px]',
];

// Splits text into what a person sees as single characters: 👍🏽 and 🧑‍💻
// are one each, not 2 or 3. null in very old browsers (then no emoji-only
// messages: everything gets a bubble).
export const GRAPHEMES =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

// Without SINGLE_EMOJI (older browsers): "starts with a pictograph" is
// close enough for a display-only decision
export const PICTOGRAPH = new RegExp('^\\p{Extended_Pictographic}', 'u');
