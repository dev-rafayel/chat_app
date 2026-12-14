// how close to the top (px) counts as "scrolled up far enough to load more"
export const LOAD_OLDER_AT = 120;
export const FIRST_RETRY_MS = 1_000;
export const MAX_RETRY_MS = 30_000;

// Typing indicator. Must match TYPING_SEND_EVERY_MS / TYPING_SHOW_MS in
// packages/shared/src/ws/constants.ts (copied: the web app imports only
// types from @chat/shared).
export const TYPING_SEND_EVERY_MS = 3_000; // send "typing" at most this often
export const TYPING_SHOW_MS = 5_000; // hide "typing…" after this long without a new one

// Account activation. Must match ACTIVATION_RESEND_COOLDOWN_MS and
// ACCOUNT_NOT_ACTIVATED_CODE in services/auth/src/modules/auth/constants.ts
export const ACTIVATION_RESEND_SECONDS = 60; // wait between "resend email" clicks
export const ACCOUNT_NOT_ACTIVATED_CODE = 'ACCOUNT_NOT_ACTIVATED';

// Avatar circle: md = the row in the Settings tab, lg = the profile panel
export const AVATAR_SIZE_CLASSES = {
  md: 'h-12 w-12 text-xl',
  lg: 'h-28 w-28 text-5xl',
} as const;

// Settings tab
export const PROFILE_LOADING_TEXT = '…'; // in a row until GET /auth/me answers
export const NOT_SET_TEXT = 'Not set'; // display name / phone not chosen
// "Joined": e.g. "December 6, 2026" (in the viewer's language)
export const JOINED_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
};

// Chips above the chat list, in this order
export const CHAT_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
] as const;

// the reaction picker's top row: the emoji you used last, newest first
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
