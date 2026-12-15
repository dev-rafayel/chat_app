import {
  EMOJI_ONLY_MAX_LENGTH,
  EMOJI_ONLY_SIZES,
  GRAPHEMES,
  MAX_EMOJI_ONLY,
  PICTOGRAPH,
  SINGLE_EMOJI,
} from '../constants';

function isEmoji(char: string): boolean {
  return SINGLE_EMOJI ? SINGLE_EMOJI.test(char) : PICTOGRAPH.test(char);
}

// How many emoji the message is, if it's ONLY emoji (spaces between are
// fine); 0 for anything else, e.g. "ok 👍", or more than MAX_EMOJI_ONLY.
export function emojiOnlyCount(body: string): number {
  const text = body.trim();
  if (!GRAPHEMES || text === '' || text.length > EMOJI_ONLY_MAX_LENGTH) {
    return 0;
  }

  let count = 0;
  for (const { segment } of GRAPHEMES.segment(text)) {
    if (/^\s+$/.test(segment)) continue; // spaces between emoji
    if (!isEmoji(segment) || ++count > MAX_EMOJI_ONLY) return 0;
  }
  return count;
}

// The Tailwind font-size class for an emoji-only message, or '' if the
// message isn't one (then it gets a normal bubble)
export function emojiOnlySize(body: string): string {
  const count = emojiOnlyCount(body);
  if (count === 0) return '';
  return EMOJI_ONLY_SIZES[Math.min(count, EMOJI_ONLY_SIZES.length - 1)] ?? '';
}
