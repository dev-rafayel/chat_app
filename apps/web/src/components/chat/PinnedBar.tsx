import { useState } from 'react';
import { MESSAGE_UNAVAILABLE_TEXT } from '@/constants';
import type { PinnedBarProps } from './types';

// Under the chat header: one pinned message at a time, the newest first.
// Clicking it scrolls to that message and moves on to the next older pin
// (after the oldest: back to the newest). ✕ unpins the one shown.
// The page gives it key={newest pin's id}: a new pin starts it over at
// the newest
export function PinnedBar({
  pins,
  personName,
  onOpen,
  onUnpin,
}: PinnedBarProps) {
  const [index, setIndex] = useState(0);
  if (pins.length === 0) return null;

  // an unpin can leave index past the end: wrap around
  const at = index % pins.length;
  const { message } = pins[at]!;

  function open() {
    onOpen(message.id);
    setIndex(at + 1); // the next click: the next older one
  }

  return (
    <div className="flex items-center gap-2 border-b border-zinc-200 bg-white px-6 py-2">
      <button
        type="button"
        onClick={open}
        className="flex min-w-0 flex-1 cursor-pointer flex-col border-l-2 border-zinc-900 pl-2 text-left"
      >
        <span className="text-xs font-medium text-zinc-900">
          Pinned message
          {pins.length > 1 && (
            <span className="font-normal text-zinc-500">
              {' '}
              · {at + 1} of {pins.length}
            </span>
          )}
        </span>
        <span className="truncate text-xs text-zinc-600">
          <span className="font-medium">{personName(message.authorId)}:</span>{' '}
          {message.unavailable ? MESSAGE_UNAVAILABLE_TEXT : message.body}
        </span>
      </button>
      {onUnpin && (
        <button
          type="button"
          onClick={() => onUnpin(message.id)}
          aria-label="Unpin this message"
          title="Unpin"
          className="shrink-0 cursor-pointer px-1 text-zinc-500 hover:text-zinc-900"
        >
          ✕
        </button>
      )}
    </div>
  );
}
