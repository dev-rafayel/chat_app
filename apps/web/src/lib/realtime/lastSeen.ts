import { LAST_SEEN_TIME_FORMAT } from './constants';

// "last seen today at 14:05" / "yesterday at 14:05" / "Dec 3 at 14:05"
// (in the viewer's language and time zone)
export function formatLastSeen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, LAST_SEEN_TIME_FORMAT);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  let day: string;
  if (date.toDateString() === now.toDateString()) day = 'today';
  else if (date.toDateString() === yesterday.toDateString()) day = 'yesterday';
  else
    day = date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      // another year: show it ("Dec 3, 2025")
      ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
    });

  return `last seen ${day} at ${time}`;
}
