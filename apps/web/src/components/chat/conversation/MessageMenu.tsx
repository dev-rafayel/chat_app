'use client';

import { useState } from 'react';
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/components/ui/ContextMenu';
import { getRecentEmojis, rememberEmoji } from '@/lib/emoji/recentEmojis';
import type { MessageMenuProps } from './types';
import { QUICK_REACTIONS_COUNT } from './constants';
import { EmojiPickerPanel } from './EmojiPickerPanel';
import { TrashIcon } from '../icons/TrashIcon';
import {
  CheckCircleIcon,
  CopyIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  ReplyIcon,
} from '../icons/LineIcons';

// The menu on a message: a row of quick reactions (your recent emoji, + for
// all of them), then Reply, Copy, Pin / Unpin, Edit (your own messages),
// Select (pick several) and Delete (asks: for me / for everyone).
export function MessageMenu({
  message,
  myId,
  x,
  y,
  pinned,
  canChange,
  onClose,
  onReact,
  onReply,
  onPin,
  onUnpin,
  onStartEdit,
  onAskDelete,
  onStartSelect,
}: MessageMenuProps) {
  // + was pressed: the full emoji picker instead of the menu
  const [allEmoji, setAllEmoji] = useState(false);
  // read once when it opens (localStorage: fine here, a click opened it)
  const [quick] = useState(() =>
    getRecentEmojis().slice(0, QUICK_REACTIONS_COUNT),
  );
  const id = message.id!; // the menu only opens on saved messages
  const mineEmoji = new Set(
    message.reactions.filter((r) => r.userId === myId).map((r) => r.emoji),
  );

  function react(emoji: string) {
    onClose();
    onReact(message, emoji);
  }

  return (
    <ContextMenu x={x} y={y} label="Message actions" onClose={onClose}>
      {allEmoji ? (
        // the picker saves the emoji as recent itself
        <EmojiPickerPanel onPick={react} />
      ) : (
        <>
          <div className="flex items-center gap-0.5 px-1 pb-1">
            {quick.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-label={`React with ${emoji}`}
                aria-pressed={mineEmoji.has(emoji)}
                onClick={() => {
                  rememberEmoji(emoji);
                  react(emoji);
                }}
                className={`flex size-9 cursor-pointer items-center justify-center rounded-full text-xl outline-none transition-transform hover:scale-115 hover:bg-fg/10 focus-visible:bg-fg/10 ${
                  mineEmoji.has(emoji) ? 'bg-fg/15' : ''
                }`}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-label="More reactions"
              onClick={() => setAllEmoji(true)}
              className="ml-auto flex size-9 cursor-pointer items-center justify-center rounded-full text-muted outline-none hover:bg-fg/10 hover:text-fg focus-visible:bg-fg/10"
            >
              <PlusIcon />
            </button>
          </div>
          <ContextMenuSeparator />

          <ContextMenuItem
            icon={<ReplyIcon />}
            label="Reply"
            onSelect={() => onReply(message)}
          />
          <ContextMenuItem
            icon={<CopyIcon />}
            label="Copy text"
            onSelect={() => {
              // no clipboard (not https, or refused): nothing to do
              navigator.clipboard?.writeText(message.body).catch(() => {});
            }}
          />
          <ContextMenuItem
            icon={<PinIcon off={pinned} />}
            label={pinned ? 'Unpin' : 'Pin'}
            onSelect={() => (pinned ? onUnpin(id) : onPin(id))}
          />
          {canChange && (
            <ContextMenuItem
              icon={<PencilIcon />}
              label="Edit"
              onSelect={() => onStartEdit({ id, body: message.body })}
            />
          )}
          <ContextMenuItem
            icon={<CheckCircleIcon />}
            label="Select"
            onSelect={onStartSelect}
          />
          <ContextMenuSeparator />
          <ContextMenuItem
            icon={<TrashIcon />}
            label="Delete"
            danger
            onSelect={onAskDelete}
          />
        </>
      )}
    </ContextMenu>
  );
}
