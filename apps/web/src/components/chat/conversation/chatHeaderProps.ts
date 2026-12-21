import { presenceText } from '@/lib/realtime/presence';
import { nameOf, typingText } from '@/lib/users';
import type { ChatHeaderInput, ChatHeaderProps } from './types';

// The top of the open chat, worked out from the page's state (a pure
// function: same input, same header). A person: typing… beats online,
// online beats last seen, then @username; the name opens their contact
// info. A group: "Ann is typing…" or "3 members", and its name opens the
// group info. Both: 🔍 (a saved chat).
// Mute, Pin, Block, Delete… are in the chat's menu in the list (right-click).
// null: no chat open
export function chatHeaderProps({
  active,
  openGroup,
  typingNames,
  isOnline,
  lastSeen,
  search,
  onToggleInfo,
}: ChatHeaderInput): ChatHeaderProps | null {
  const searchProps = active?.conversation
    ? { searchOpen: search.open, onToggleSearch: search.toggle }
    : {};

  if (openGroup) {
    return {
      ...searchProps,
      title: openGroup.title,
      avatar: { id: openGroup.id, group: true, src: openGroup.avatarUrl },
      status: openGroup.removed
        ? 'You were removed'
        : typingText(typingNames) || `${openGroup.memberIds.length} members`,
      onToggleInfo,
    };
  }
  if (active?.type !== 'direct') return null;

  const person = active.user;
  return {
    ...searchProps,
    title: nameOf(person),
    avatar: {
      id: person.id,
      src: person.avatarUrl,
      online: isOnline(person.id),
    },
    status:
      typingNames.length > 0
        ? 'typing…'
        : presenceText(person, isOnline, lastSeen),
    onToggleInfo,
  };
}
