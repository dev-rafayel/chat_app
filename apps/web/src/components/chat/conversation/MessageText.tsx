import type { MessageTextProps, QuoteProps } from './types';
import { splitMentions } from '@/lib/messages/mentions';
import { splitMatches } from '@/lib/messages/search';

// The message a reply answers, at the top of its bubble. Clicking it
// scrolls there; a deleted one only says so
export function Quote({ quote, onMine, personName, onOpen }: QuoteProps) {
  const box = `mb-1 block w-full rounded-md border-l-2 px-2 py-1 text-left text-xs leading-snug ${
    onMine ? 'border-white/60 bg-white/10' : 'border-zinc-400 bg-zinc-100'
  }`;
  if (quote.deleted) {
    return <span className={`${box} italic opacity-70`}>Deleted message</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(quote.id)}
      className={`${box} cursor-pointer`}
    >
      <span className="block font-medium">{personName(quote.authorId)}</span>
      <span className="line-clamp-2 opacity-80">{quote.body}</span>
    </button>
  );
}

// The text, with the people it @mentions highlighted (yours stands out).
// Only ids the server confirmed: "@someone" typed by hand stays plain
// While searching, the text searched for is marked in yellow too
export function MessageText({
  body,
  highlight,
  mentionIds,
  myId,
  onDark,
  usernameOf,
}: MessageTextProps) {
  if (!highlight && (!mentionIds?.length || !usernameOf)) return body;

  const usernames = new Set(
    (usernameOf ? (mentionIds ?? []) : []).flatMap(
      (id) => usernameOf?.(id)?.toLowerCase() ?? [],
    ),
  );
  const mine = usernameOf?.(myId)?.toLowerCase();
  return splitMentions(body, usernames).map((piece, i) =>
    piece.username ? (
      <span
        key={i}
        className={
          piece.username === mine
            ? 'rounded bg-amber-100 px-0.5 font-medium text-amber-900'
            : onDark
              ? 'font-semibold text-sky-300'
              : 'font-medium text-sky-700'
        }
      >
        {piece.text}
      </span>
    ) : (
      splitMatches(piece.text, highlight ?? '').map((part, j) =>
        part.match ? (
          <mark
            key={`${i}-${j}`}
            className="rounded-sm bg-yellow-200 px-px text-zinc-900"
          >
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )
    ),
  );
}
