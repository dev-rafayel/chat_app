'use client';

import { useRef, useState } from 'react';
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/components/ui/ContextMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { deleteChat } from '@/lib/conversations/deleteChat';
import { setMuted } from '@/lib/stores/conversations';
import { blocks, favorites } from '@/lib/stores/people';
import { nameOf } from '@/lib/users';
import { CHAT_CONFIRM_TEXTS } from '../sidebar/constants';
import { BellIcon } from '../icons/BellIcon';
import { BlockIcon } from '../icons/BlockIcon';
import { StarIcon } from '../icons/StarIcon';
import { TrashIcon } from '../icons/TrashIcon';
import type { ContactActionsProps } from './types';

// The two big buttons in a contact info, like Telegram's: Message (opens
// your chat with them) and More (a menu: Mute, favorites, then in red Block
// and Delete chat). Mute and Delete only once you have a chat with them;
// a deleted account can't be starred or blocked.
// Block (not Unblock) and Delete ask first
export function ContactActions({
  person,
  item,
  onMessage,
  onOverlayChange,
}: ContactActionsProps) {
  const favoriteIds = favorites.useIds();
  const blockedIds = blocks.useIds();
  const moreButton = useRef<HTMLButtonElement>(null);
  // where the More menu opens (under its button); null = closed
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const [confirm, setConfirm] = useState<'block' | 'delete' | null>(null);

  const conversation = item?.conversation ?? null;
  const name = nameOf(person);
  const blocked = blockedIds.has(person.id);

  // the contact info's Escape must not close it while these are open
  function openMenu() {
    const r = moreButton.current?.getBoundingClientRect();
    if (!r) return;
    setMenuAt({ x: r.left, y: r.bottom + 4 });
    onOverlayChange(true);
  }
  function closeMenu() {
    setMenuAt(null);
    onOverlayChange(false);
  }
  function ask(kind: 'block' | 'delete') {
    setConfirm(kind);
    onOverlayChange(true);
  }
  function closeConfirm() {
    setConfirm(null);
    onOverlayChange(false);
  }

  const [title, text, confirmLabel] = confirm
    ? CHAT_CONFIRM_TEXTS[confirm](name)
    : ['', '', ''];

  return (
    <>
      <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3">
        <ActionButton label="Message" onClick={onMessage}>
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
        </ActionButton>
        <ActionButton
          ref={moreButton}
          label="More"
          onClick={openMenu}
          expanded={!!menuAt}
        >
          <circle cx="5" cy="12" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
        </ActionButton>
      </div>

      {menuAt && (
        <ContextMenu
          x={menuAt.x}
          y={menuAt.y}
          label="Contact actions"
          onClose={closeMenu}
        >
          {conversation && (
            <ContextMenuItem
              icon={<BellIcon off={!conversation.muted} />}
              label={conversation.muted ? 'Unmute' : 'Mute'}
              onSelect={() =>
                void setMuted(conversation.id, !conversation.muted)
              }
            />
          )}
          {!person.deleted && (
            <ContextMenuItem
              icon={<StarIcon filled={favoriteIds.has(person.id)} />}
              label={
                favoriteIds.has(person.id)
                  ? 'Remove from favorites'
                  : 'Add to favorites'
              }
              onSelect={() => void favorites.toggle(person.id)}
            />
          )}
          <ContextMenuSeparator />
          {!person.deleted && (
            <ContextMenuItem
              icon={<BlockIcon />}
              label={blocked ? 'Unblock' : 'Block'}
              danger
              // unblocking is easy to undo: no question
              onSelect={() =>
                blocked ? void blocks.toggle(person.id) : ask('block')
              }
            />
          )}
          {conversation && (
            <ContextMenuItem
              icon={<TrashIcon />}
              label="Delete chat"
              danger
              onSelect={() => ask('delete')}
            />
          )}
        </ContextMenu>
      )}

      {confirm && (
        <ConfirmDialog
          title={title}
          text={text}
          confirmLabel={confirmLabel}
          onConfirm={() => {
            if (confirm === 'block') void blocks.change(person.id, true);
            else if (conversation) void deleteChat(conversation.id);
          }}
          onClose={closeConfirm}
        />
      )}
    </>
  );
}

// a big square-ish button: an icon over its label (Telegram's style)
function ActionButton({
  ref,
  label,
  onClick,
  expanded,
  children,
}: {
  ref?: React.Ref<HTMLButtonElement>;
  label: string;
  onClick: () => void;
  expanded?: boolean; // More: its menu is open
  children: React.ReactNode; // the icon's svg shapes
}) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-haspopup={expanded === undefined ? undefined : 'menu'}
      aria-expanded={expanded}
      className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-line bg-surface py-3 text-sm font-medium text-accent hover:bg-fill"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
      {label}
    </button>
  );
}
