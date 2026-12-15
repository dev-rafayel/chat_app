'use client';

import { type MouseEvent, useEffect, useRef, useState } from 'react';
import { EmojiPicker, type EmojiPickerListComponents } from 'frimousse';
import { getRecentEmojis, rememberEmoji } from '@/lib/recentEmojis';
import { skinToneVariations } from '@/lib/skinTones';
import { PICKER_HEIGHT, TONE_BAR_HEIGHT, TONE_BAR_WIDTH } from '@/constants';

// The skin tone bar opened by a right-click: the emoji in each tone, and
// where to show it (px, inside the panel)
type ToneBar = { variations: string[]; left: number; top: number };

type EmojiPickerPanelProps = {
  onPick: (emoji: string) => void; // also saved as a recent emoji
};

// The emoji picker itself: recent row, search, all emoji, and a skin tone
// bar on right-click. Used for reactions and in the message composer; the
// caller decides where it shows and when it closes.
export function EmojiPickerPanel({ onPick }: EmojiPickerPanelProps) {
  const [toneBar, setToneBar] = useState<ToneBar | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toneBarRef = useRef<HTMLDivElement>(null);

  // while the bar is open: a click outside it, or Escape, closes only the
  // bar. Escape is caught in the capture phase and stopped, so the popover
  // around this panel doesn't close too.
  useEffect(() => {
    if (!toneBar) return;
    function onPointerDown(e: PointerEvent) {
      if (!toneBarRef.current?.contains(e.target as Node)) setToneBar(null);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setToneBar(null);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [toneBar]);

  function pick(emoji: string) {
    setToneBar(null);
    rememberEmoji(emoji); // top of the "recent" row next time
    onPick(emoji);
  }

  // Right-click on an emoji that has skin tones: show the bar with all of
  // them just above it (below, if there's no room). Emoji without tones
  // keep the browser's normal menu.
  function openToneBar(e: MouseEvent) {
    const button = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-emoji]',
    );
    const panel = panelRef.current;
    if (!button || !panel) return;

    const variations = skinToneVariations(button.dataset.emoji ?? '');
    if (variations.length === 0) return;
    e.preventDefault();

    const at = button.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const centered = at.left - box.left + at.width / 2 - TONE_BAR_WIDTH / 2;
    const above = at.top - box.top - TONE_BAR_HEIGHT - 4;
    setToneBar({
      variations,
      left: Math.min(Math.max(centered, 4), box.width - TONE_BAR_WIDTH - 4),
      top: above >= 0 ? above : at.bottom - box.top + 4,
    });
  }

  return (
    <div
      ref={panelRef}
      onContextMenu={openToneBar}
      // Enter in the search picks the highlighted emoji (frimousse does
      // that first). Stop it there: inside the composer's <form>, Enter in
      // an input would also submit the form and send the message.
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
      className="relative"
    >
      <EmojiPicker.Root
        onEmojiSelect={({ emoji }) => pick(emoji)}
        columns={8}
        style={{ height: PICKER_HEIGHT }}
        className="isolate flex w-fit flex-col overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-zinc-200"
      >
        <RecentEmojis onPick={pick} />
        <EmojiPicker.Search
          autoFocus
          placeholder="Search emoji…"
          className="z-10 mx-2 mt-2 appearance-none rounded-md bg-zinc-100 px-2.5 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-2 focus:ring-indigo-300"
        />
        <EmojiPicker.Viewport
          // the bar points at an emoji: if the list moves, it'd point
          // at the wrong one
          onScroll={() => setToneBar(null)}
          className="relative flex-1 outline-none"
        >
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

      {toneBar && (
        <div
          ref={toneBarRef}
          role="group"
          aria-label="Skin tones"
          style={{ left: toneBar.left, top: toneBar.top }}
          className="reaction-pop absolute z-30 flex rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-200"
        >
          {toneBar.variations.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => pick(emoji)}
              aria-label={emoji}
              className="flex size-8 cursor-pointer items-center justify-center rounded-md text-lg transition-transform hover:scale-125 hover:bg-zinc-100"
            >
              {emoji}
            </button>
          ))}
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
      <p className="flex justify-between px-1.5 pb-1 text-xs text-zinc-500">
        <span className="font-medium">Recent</span>
        <span className="text-zinc-400 pointer-coarse:hidden">
          Right-click ✋ for skin tones
        </span>
      </p>
      <div className="grid grid-cols-6 gap-0.5">
        {recent.map((emoji) => (
          <button
            key={emoji}
            type="button"
            data-emoji={emoji} // for the skin tone right-click
            onClick={() => onPick(emoji)}
            aria-label={emoji}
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
      // a <button> in a <form> is a submit button unless told otherwise:
      // in the composer, picking an emoji would send the message
      type="button"
      className="flex size-8 items-center justify-center rounded-md text-lg data-[active]:bg-zinc-100"
      data-emoji={emoji.emoji} // for the skin tone right-click
      {...props}
    >
      {emoji.emoji}
    </button>
  ),
};
