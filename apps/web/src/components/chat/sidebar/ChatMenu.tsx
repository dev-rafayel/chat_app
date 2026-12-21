'use client';

import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/components/ui/ContextMenu';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { setMuted, setPinned } from '@/lib/stores/conversations';
import { openItem, setInfoFor } from '@/lib/stores/navigation';
import { blocks, favorites } from '@/lib/stores/people';
import { deleteChat } from '@/lib/conversations/deleteChat';
import { groupActions } from '@/lib/conversations/groupActions';
import { errorContext, logger } from '@/lib/logger';
import { nameOf } from '@/lib/users';
import type { ConversationItem } from '@/lib/types';
import type { ChatConfirmDialogProps, ChatMenuProps } from './types';
import { CHAT_CONFIRM_TEXTS } from './constants';
import { BellIcon } from '../icons/BellIcon';
import { BlockIcon } from '../icons/BlockIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { LeaveIcon, PinIcon } from '../icons/LineIcons';
import { TrashIcon } from '../icons/TrashIcon';
import { StarIcon } from '../icons/StarIcon';

// The menu on a chat in the list. Every chat: Pin / Unpin, Mute / Unmute
// (not a group you were removed from). A person: favorites; then, in red at
// the bottom, Block and Delete chat. A group: Group info, Leave group
// (removed: only Delete chat).
// Block (not Unblock), Delete and Leave ask first (onAskConfirm).
export function ChatMenu({ item, x, y, onClose, onAskConfirm }: ChatMenuProps) {
  const { conversation, user } = item;
  const favoriteIds = favorites.useIds();
  const blockedIds = blocks.useIds();
  const group = conversation.type === 'group' ? conversation : null;
  const pinned = !!conversation.pinnedAt;

  return (
    <ContextMenu x={x} y={y} label="Chat actions" onClose={onClose}>
      <ContextMenuItem
        icon={<PinIcon off={pinned} />}
        label={pinned ? 'Unpin' : 'Pin to top'}
        onSelect={() => void setPinned(conversation.id, !pinned)}
      />
      {!group?.removed && (
        <ContextMenuItem
          icon={<BellIcon off={!conversation.muted} />}
          label={conversation.muted ? 'Unmute' : 'Mute'}
          onSelect={() => void setMuted(conversation.id, !conversation.muted)}
        />
      )}

      {/* a person (not a deleted account: nothing to star or block) */}
      {!group && user && (
        <ContextMenuItem
          icon={<StarIcon filled={favoriteIds.has(user.id)} />}
          label={
            favoriteIds.has(user.id)
              ? 'Remove from favorites'
              : 'Add to favorites'
          }
          onSelect={() => void favorites.toggle(user.id)}
        />
      )}
      {group && !group.removed && (
        <ContextMenuItem
          icon={<InfoIcon />}
          label="Group info"
          onSelect={() => {
            openItem(item);
            setInfoFor(group.id);
          }}
        />
      )}

      <ContextMenuSeparator />
      {/* the red ones at the bottom: Block, then Delete / Leave */}
      {!group && user && (
        <ContextMenuItem
          icon={<BlockIcon />}
          label={blockedIds.has(user.id) ? 'Unblock' : 'Block'}
          danger
          // unblocking is easy to undo: no question
          onSelect={() =>
            blockedIds.has(user.id)
              ? void blocks.toggle(user.id)
              : onAskConfirm('block')
          }
        />
      )}
      {group && !group.removed ? (
        <ContextMenuItem
          icon={<LeaveIcon />}
          label="Leave group"
          danger
          onSelect={() => onAskConfirm('leave')}
        />
      ) : (
        <ContextMenuItem
          icon={<TrashIcon />}
          label="Delete chat"
          danger
          onSelect={() => onAskConfirm(group ? 'deleteRemoved' : 'delete')}
        />
      )}
    </ContextMenu>
  );
}

// the question a chat menu action asks, and doing it once confirmed
export function ChatConfirmDialog({
  item,
  kind,
  onClose,
}: ChatConfirmDialogProps) {
  const [title, text, confirmLabel] = CHAT_CONFIRM_TEXTS[kind](nameIn(item));
  const id = item.conversation.id;

  function confirm() {
    switch (kind) {
      case 'block':
        if (item.user) void blocks.change(item.user.id, true);
        return;
      case 'delete':
        void deleteChat(id);
        return;
      // leaving, and deleting a group you were removed from, are the same
      // request: your row goes, and the chat leaves your list
      case 'leave':
      case 'deleteRemoved':
        groupActions(id)
          .onLeave()
          .catch((err) =>
            logger.warn('leave group failed', {
              conversationId: id,
              ...errorContext(err),
            }),
          );
        return;
    }
  }

  return (
    <ConfirmDialog
      title={title}
      text={text}
      confirmLabel={confirmLabel}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
}

// the person's name, or the group's title (for the dialog's text)
function nameIn({ conversation, user }: ConversationItem) {
  if (conversation.type === 'group') return conversation.title;
  return user ? nameOf(user) : 'the other person';
}
