'use client';

import { useEffect, useRef, useState } from 'react';
import { EmojiPicker, type EmojiPickerListComponents } from 'frimousse';
import { groupReactions } from '@/lib/messages';
import { getRecentEmojis, rememberEmoji } from '@/lib/recentEmojis';
import type { ReactionChipsProps, ReactionPickerProps } from './types';

// The picker is ~460px tall: open it upward only if there's room above
// the button inside the message list, otherwise downward.
const PICKER_HEIGHT = 460;

// The badges hanging off the bubble's bottom corner: one round badge per
// emoji, with a count only when more than one person chose it. The ring in
// the page's background color makes them look cut out of the bubble.
// Clicking one reacts with that emoji (or removes it, if it's already yours).
export function ReactionChips({
  message,
  myId,
  mine,
  onReact,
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
      className={`absolute top-full z-10 -mt-2 flex gap-0.5 ${mine ? 'left-0' : 'right-0'}`}
    >
      {chips.map((chip) => (
        <button
          key={chip.emoji}
          type="button"
          aria-pressed={chip.mine}
          aria-label={`${chip.emoji} ${chip.count}${chip.mine ? ', including you' : ''}`}
          onClick={() => onReact(message, chip.emoji)}
          // 34×22 including the 2px border in the page color (the "cut out" edge)
          // (key = emoji, so a new emoji is a new button and its animation plays)
          className={`flex h-[22px] min-w-[34px] cursor-pointer items-center justify-center gap-1 rounded-full border-2 border-stone-50 bg-[#262626] px-2 transition-transform hover:scale-110 hover:bg-[#333333] ${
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
  const [open, setOpen] = useState(false);
  const [upward, setUpward] = useState(true);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // while open: a click outside, or Escape, closes it
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      // measured on click, not on render: the message may have scrolled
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
    rememberEmoji(emoji); // top of the "recent" row next time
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
          <EmojiPicker.Root
            onEmojiSelect={({ emoji }) => pick(emoji)}
            columns={8}
            className="isolate flex h-[460px] w-fit flex-col overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-zinc-200"
          >
            <RecentEmojis onPick={pick} />
            <EmojiPicker.Search
              autoFocus
              placeholder="Search emoji…"
              className="z-10 mx-2 mt-2 appearance-none rounded-md bg-zinc-100 px-2.5 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-2 focus:ring-indigo-300"
            />
            <EmojiPicker.Viewport className="relative flex-1 outline-none">
              <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
                Loading…
              </EmojiPicker.Loading>
              <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">
                No emoji found
              </EmojiPicker.Empty>
              <EmojiPicker.List
                className="select-none pb-1.5"
                components={listParts}
              />
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </div>
      )}
    </div>
  );
}

// The top row of the picker: your 12 most recent emoji, one click each.
// Its own component so localStorage is read when the picker opens (in the
// browser, after a click), never during the server render.
function RecentEmojis({ onPick }: { onPick: (emoji: string) => void }) {
  const [recent] = useState(getRecentEmojis);

  return (
    <div className="border-b border-zinc-100 px-1.5 pb-1.5 pt-2">
      <p className="px-1.5 pb-1 text-xs font-medium text-zinc-500">Recent</p>
      <div className="grid grid-cols-6 gap-0.5">
        {recent.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onPick(emoji)}
            aria-label={`React with ${emoji}`}
            className="flex h-9 cursor-pointer items-center justify-center rounded-lg text-xl transition-transform hover:scale-125 hover:bg-zinc-100"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

// Defined once, outside the component: new functions on every render
// would make the picker re-create every row.
const listParts: Partial<EmojiPickerListComponents> = {
  CategoryHeader: ({ category, ...props }) => (
    <div
      className="bg-white px-3 pb-1.5 pt-3 text-xs font-medium text-zinc-500"
      {...props}
    >
      {category.label}
    </div>
  ),
  Row: ({ children, ...props }) => (
    <div className="scroll-my-1.5 px-1.5" {...props}>
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button
      className="flex size-8 items-center justify-center rounded-md text-lg data-[active]:bg-zinc-100"
      {...props}
    >
      {emoji.emoji}
    </button>
  ),
};

function SmileyIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" />
      <path d="M9 9.5h.01M15 9.5h.01" />
    </svg>
  );
}
