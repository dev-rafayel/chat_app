import type { Conversation, GroupConversation } from '@/lib/types';
import { blocks, favorites } from '@/lib/stores/people';
import { setMuted } from '@/lib/stores/conversations';
import { deleteChat } from '@/lib/conversations/deleteChat';
import { presenceText } from '@/lib/realtime/presence';
import { nameOf, typingText } from '@/lib/users';
import type { ChatHeaderInput, ChatHeaderProps } from './types';

// The top of the open chat, worked out from the page's state (a pure
// function: same input, same header). A person: typing… beats online,
// online beats last seen, then @username; the star, Block, and the trash
// can (a saved chat). A group:
// "Ann is typing…" or "3 members"; ⓘ. Both: the bell (a saved chat you're
// in) and 🔍 (a saved chat). null: no chat open
export function chatHeaderProps({
  active,
  openGroup,
  listed,
  typingNames,
  isOnline,
  lastSeen,
  favoriteIds,
  blockedIds,
  search,
  infoOpen,
  onToggleInfo,
}: ChatHeaderInput): ChatHeaderProps | null {
  const muteProps = bellProps(listed, openGroup);
  const searchProps = active?.conversation
    ? { searchOpen: search.open, onToggleSearch: search.toggle }
    : {};

  if (openGroup) {
    return {
      ...muteProps,
      ...searchProps,
      title: openGroup.title,
      avatar: { group: true, src: openGroup.avatarUrl },
      status: openGroup.removed
        ? 'You were removed'
        : typingText(typingNames) || `${openGroup.memberIds.length} members`,
      infoOpen,
      onToggleInfo,
    };
  }
  if (active?.type !== 'direct') return null;

  const person = active.user;
  return {
    ...muteProps,
    ...searchProps,
    title: nameOf(person),
    avatar: { src: person.avatarUrl, online: isOnline(person.id) },
    status:
      typingNames.length > 0
        ? 'typing…'
        : presenceText(person, isOnline, lastSeen),
    favorite: favoriteIds.has(person.id),
    onToggleFavorite: () => void favorites.toggle(person.id),
    blocked: blockedIds.has(person.id),
    onToggleBlock: () => void blocks.toggle(person.id),
    // not saved yet: nothing to delete
    ...(listed ? { onDeleteChat: () => void deleteChat(listed.id) } : {}),
  };
}

// the bell: the open chat as the list has it (whether it's muted lives
// there). None for a direct chat not saved yet, or a group you were
// removed from
function bellProps(
  listed: Conversation | undefined,
  openGroup: GroupConversation | null,
) {
  if (!listed || openGroup?.removed) return {};
  return {
    muted: listed.muted,
    onToggleMute: () => void setMuted(listed.id, !listed.muted),
  };
}
