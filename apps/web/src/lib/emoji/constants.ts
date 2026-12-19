// Constants used only by lib/emoji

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
