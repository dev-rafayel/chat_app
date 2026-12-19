import type { ConversationItem, SearchUser } from '@/lib/types';
import { nameOf } from '@/lib/users';

// Facts worked out from the chat list (the conversations store's items). Pure
// functions: the list is the newest copy of every chat, so the page asks it
// instead of keeping its own copies. null = the list isn't loaded yet
type Items = ConversationItem[] | null;

// a chat as the list has it now (members, muted, photo…), if it's there
export function findListed(items: Items, conversationId: string | undefined) {
  if (!conversationId) return undefined;
  return items?.find((i) => i.conversation.id === conversationId)?.conversation;
}

export function isGroupChat(items: Items, conversationId: string): boolean {
  return findListed(items, conversationId)?.type === 'group';
}

// the people behind your favorite ids, for the Favorites panel (names come
// from the list; someone not in it can't be shown)
export function favoritePeopleOf(
  items: Items,
  favoriteIds: ReadonlySet<string>,
): SearchUser[] {
  return (
    items?.flatMap((i) =>
      i.user && favoriteIds.has(i.user.id) ? [i.user] : [],
    ) ?? []
  );
}

// Settings → Notifications → Muted chats: their names
export function mutedChatsOf(items: Items): { id: string; name: string }[] {
  return (
    items?.flatMap(({ conversation, user }) =>
      conversation.muted
        ? [
            {
              id: conversation.id,
              name:
                conversation.type === 'group'
                  ? conversation.title
                  : user
                    ? nameOf(user)
                    : 'Deleted user',
            },
          ]
        : [],
    ) ?? []
  );
}

// the badge on the Chats tab: chats with something unread, counted from the
// full list (not the search-filtered one). Muted chats don't count: they
// don't ask for attention
export function unreadChatsCount(items: Items): number {
  return (
    items?.filter(
      (i) => i.conversation.unreadCount > 0 && !i.conversation.muted,
    ).length ?? 0
  );
}

// who you can put in a group: the people you have direct chats with, but
// not ones you blocked or deleted accounts (the server refuses them;
// someone who blocked YOU can't be hidden here, you don't know it: the
// server refuses those too)
export function contactsOf(
  items: Items,
  blockedIds: ReadonlySet<string>,
): SearchUser[] {
  return (
    items?.flatMap((i) =>
      i.conversation.type === 'direct' &&
      i.user &&
      !i.user.deleted &&
      !blockedIds.has(i.user.id)
        ? [i.user]
        : [],
    ) ?? []
  );
}

// whose online status to watch: the other side of each direct chat, the
// open direct chat's person, and the members of an open group info. At most
// 100 (the gateway's limit)
export function presenceWatchIds(
  items: Items,
  extraIds: string[],
  myId: string | undefined,
): string[] {
  return [
    ...new Set([
      ...(items ?? []).flatMap((i) =>
        i.conversation.type === 'direct' ? [i.conversation.otherUserId] : [],
      ),
      ...extraIds.filter((id) => id !== myId),
    ]),
  ].slice(0, 100);
}
