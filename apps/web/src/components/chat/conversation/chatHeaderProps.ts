import type { Conversation, GroupConversation } from '@/lib/types';
import { presenceText } from '@/lib/realtime/presence';
import { nameOf, typingText } from '@/lib/users';
import type { ChatHeaderInput, ChatHeaderProps } from './types';

// The top of the open chat, worked out from the page's state (a pure
// function: same input, same header). A person: typing… beats online,
// online beats last seen, then @username; the star, Block. A group:
// "Ann is typing…" or "3 members"; ⓘ. Both: the bell (a saved chat you're
// in) and 🔍 (a saved chat). null: no chat open
export function chatHeaderProps({
  active,
  openGroup,
  listed,
  typingNames,
  isOnline,
  lastSeen,
  favorites,
  blocks,
  onSetMuted,
  search,
  infoOpen,
  onToggleInfo,
}: ChatHeaderInput): ChatHeaderProps | null {
  const muteProps = bellProps(listed, openGroup, onSetMuted);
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
    favorite: favorites.ids.has(person.id),
    onToggleFavorite: () => favorites.toggle(person.id),
    blocked: blocks.ids.has(person.id),
    onToggleBlock: () =>
      blocks.ids.has(person.id)
        ? blocks.unblock(person.id)
        : blocks.block(person.id),
  };
}

// the bell: the open chat as the list has it (whether it's muted lives
// there). None for a direct chat not saved yet, or a group you were
// removed from
function bellProps(
  listed: Conversation | undefined,
  openGroup: GroupConversation | null,
  onSetMuted: (conversationId: string, muted: boolean) => void,
) {
  if (!listed || openGroup?.removed) return {};
  return {
    muted: listed.muted,
    onToggleMute: () => onSetMuted(listed.id, !listed.muted),
  };
}
