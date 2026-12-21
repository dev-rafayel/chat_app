'use client';

import { useState } from 'react';
import { groupReactions } from '@/lib/messages/messages';
import type { ReactionChipsProps } from './types';

// The badges hanging off the bubble's bottom corner: one round badge per
// emoji, with a count only when more than one person chose it. The ring in
// the page's background color makes them look cut out of the bubble.
// Clicking one reacts with that emoji (or removes it, if it's already yours).
export function ReactionChips({
  message,
  myId,
  mine,
  onReact,
  readOnly = false,
}: ReactionChipsProps) {
  // the emoji already there when this bubble first appeared (opening the
  // chat): those just show; only ones added later pop in
  const [atMount] = useState(
    () => new Set(message.reactions.map((r) => r.emoji)),
  );
  const chips = groupReactions(message.reactions, myId);
  if (chips.length === 0) return null;

  return (
    <div
      className={`absolute top-full z-10 -mt-2 flex gap-0.5 ${mine ? 'right-0' : 'left-0'}`}
    >
      {chips.map((chip) => (
        <button
          key={chip.emoji}
          type="button"
          aria-pressed={chip.mine}
          aria-label={`${chip.emoji} ${chip.count}${chip.mine ? ', including you' : ''}`}
          onClick={() => onReact(message, chip.emoji)}
          disabled={readOnly}
          // 34×22 including the 2px border in the page color (the "cut out" edge)
          // (key = emoji, so a new emoji is a new button and its animation plays)
          className={`flex h-[22px] min-w-[34px] cursor-pointer items-center disabled:cursor-default disabled:hover:scale-100 justify-center gap-1 rounded-full border-2 border-canvas bg-fill-strong px-2 transition-transform hover:scale-110 ${
            atMount.has(chip.emoji) ? '' : 'reaction-pop'
          }`}
        >
          <span className="text-[12px] leading-none">{chip.emoji}</span>
          {chip.count > 1 && (
            <span className="text-[11px] font-medium leading-none tabular-nums text-secondary">
              {chip.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
