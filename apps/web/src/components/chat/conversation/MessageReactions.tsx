'use client';

import { useState } from 'react';
import { groupReactions } from '@/lib/messages/messages';
import { usePopover } from '@/lib/hooks/conversation/usePopover';
import type { ReactionChipsProps, ReactionPickerProps } from './types';
import { PICKER_HEIGHT } from './constants';
import { EmojiPickerPanel } from './EmojiPickerPanel';
import { SmileyIcon } from '../icons/SmileyIcon';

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
          className={`flex h-[22px] min-w-[34px] cursor-pointer items-center disabled:cursor-default disabled:hover:scale-100 justify-center gap-1 rounded-full border-2 border-stone-50 bg-[#262626] px-2 transition-transform hover:scale-110 hover:bg-[#333333] ${
            atMount.has(chip.emoji) ? '' : 'reaction-pop'
          }`}
        >
          <span className="text-[12px] leading-none">{chip.emoji}</span>
          {chip.count > 1 && (
            <span className="text-[11px] font-medium leading-none tabular-nums text-neutral-300">
              {chip.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// The smiley button next to a bubble (shown on hover) and its picker popover.
export function ReactionPicker({
  message,
  mine,
  onReact,
}: ReactionPickerProps) {
  const { open, setOpen, wrapperRef, buttonRef } = usePopover();
  const [upward, setUpward] = useState(true);

  function toggle() {
    if (!open) {
      // measured on click, not on render: the message may have scrolled.
      // Open upward only if there's room above the button in the list.
      const button = buttonRef.current;
      const list = button?.closest('ul');
      if (button && list) {
        const roomAbove =
          button.getBoundingClientRect().top - list.getBoundingClientRect().top;
        setUpward(roomAbove > PICKER_HEIGHT);
      }
    }
    setOpen(!open);
  }

  function pick(emoji: string) {
    setOpen(false);
    onReact(message, emoji);
  }

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label="Add reaction"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 focus-visible:opacity-100 pointer-coarse:opacity-100 ${
          open
            ? 'bg-zinc-100 text-zinc-700 opacity-100'
            : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <SmileyIcon />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a reaction"
          className={`absolute z-20 ${upward ? 'bottom-full mb-1' : 'top-full mt-1'} ${
            mine ? 'right-0' : 'left-0'
          }`}
        >
          <EmojiPickerPanel onPick={pick} />
        </div>
      )}
    </div>
  );
}
