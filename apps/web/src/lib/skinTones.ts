import { ANY_TONE, TONE_BASE, TONE_MODIFIERS, SINGLE_EMOJI } from '../constants';

// Skin tones: 👍 + a tone modifier (🏻🏼🏽🏾🏿) = 👍🏽, one emoji to Unicode.
// So a toned emoji is just a different string: nothing else to store.


// The emoji in every skin tone: [default, light, …, dark].
// Empty if it has no tones (😀, 🔥, flags…).
export function skinToneVariations(emoji: string): string[] {
  const base = emoji.replace(ANY_TONE, ''); // 👍🏽 → 👍 (from the recent row)
  const [first] = base; // the first code point, not the first UTF-16 unit
  if (!first || !TONE_BASE.test(first)) return [];

  // the tone goes right after the first person or hand. A variation
  // selector (✌️ = ✌ + FE0F) is dropped then: ✌🏽, not ✌🏽️
  const rest = base.slice(first.length).replace(/^️/, '');
  const toned = TONE_MODIFIERS.map((tone) => first + tone + rest);

  // Some sequences can't take a tone this way (👩‍❤️‍👨 needs one per person):
  // keep only real emoji, or the server would refuse them
  const valid = SINGLE_EMOJI
    ? toned.filter((e) => SINGLE_EMOJI!.test(e))
    : rest === ''
      ? toned // old browser: only the simple ones (👍 → 👍🏽) are certain
      : [];

  return valid.length > 0 ? [base, ...valid] : [];
}
