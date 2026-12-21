'use client';

import { useState } from 'react';
import { ContextMenu, ContextMenuItem } from '@/components/ui/ContextMenu';
import { CheckCircleIcon } from '../icons/LineIcons';
import type { ChatsHeaderProps } from './types';
import { SELECTED_CHATS_TEXT } from './constants';

// The top of the Chats tab: "…" on the left (its menu: Select chats) and
// "Chats" in the middle. While selecting, "…" becomes Cancel and the title
// says how many are picked.
export function ChatsHeader({
  selectedCount,
  onStartSelect,
  onCancelSelect,
}: ChatsHeaderProps) {
  // the "…" menu, opened under the button
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const selecting = selectedCount !== null;

  return (
    <header className="relative flex h-11 items-center justify-center px-3">
      {selecting ? (
        <button
          type="button"
          onClick={onCancelSelect}
          className="absolute left-3 cursor-pointer rounded-md px-1 py-1 text-sm font-medium text-accent hover:text-accent-hover"
        >
          Cancel
        </button>
      ) : (
        <button
          type="button"
          aria-label="More"
          aria-haspopup="menu"
          aria-expanded={menuAt !== null}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setMenuAt({ x: r.left, y: r.bottom + 6 });
          }}
          className="absolute left-3 flex size-7 cursor-pointer items-center justify-center rounded-full bg-fill text-fg hover:bg-fill-strong"
        >
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <circle cx="6" cy="12" r="1.7" fill="currentColor" />
            <circle cx="12" cy="12" r="1.7" fill="currentColor" />
            <circle cx="18" cy="12" r="1.7" fill="currentColor" />
          </svg>
        </button>
      )}
      <h2 aria-live="polite" className="text-[15px] font-semibold">
        {selecting ? SELECTED_CHATS_TEXT(selectedCount) : 'Chats'}
      </h2>
      {menuAt && (
        <ContextMenu
          x={menuAt.x}
          y={menuAt.y}
          label="Chats"
          onClose={() => setMenuAt(null)}
        >
          <ContextMenuItem
            icon={<CheckCircleIcon />}
            label="Select chats"
            onSelect={onStartSelect}
          />
        </ContextMenu>
      )}
    </header>
  );
}
