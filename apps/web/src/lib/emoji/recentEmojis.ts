import {
  RECENT_EMOJIS_KEY,
  DEFAULT_RECENT_EMOJIS,
  RECENT_EMOJIS_MAX,
} from './constants';

// The emoji you reacted with last, kept in localStorage (per browser),
// newest first. Topped up with defaults so the row is always full.
// Browser only: call it from an event handler or after the picker opens.
export function getRecentEmojis(): string[] {
  let saved: string[] = [];
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(RECENT_EMOJIS_KEY) ?? '[]',
    );
    // anything else in there (edited by hand, an old format) is ignored
    if (Array.isArray(parsed)) {
      saved = parsed.filter((e): e is string => typeof e === 'string');
    }
  } catch {
    // broken JSON, or storage blocked: just use the defaults
  }
  const fill = DEFAULT_RECENT_EMOJIS.filter((e) => !saved.includes(e));
  return [...saved, ...fill].slice(0, RECENT_EMOJIS_MAX);
}

// move this emoji to the front (added, or moved up if already there)
export function rememberEmoji(emoji: string) {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(RECENT_EMOJIS_KEY) ?? '[]',
    );
    const list = Array.isArray(saved)
      ? saved.filter((e): e is string => typeof e === 'string' && e !== emoji)
      : [];
    localStorage.setItem(
      RECENT_EMOJIS_KEY,
      JSON.stringify([emoji, ...list].slice(0, RECENT_EMOJIS_MAX)),
    );
  } catch {
    // storage full or blocked: the row just won't update
  }
}
