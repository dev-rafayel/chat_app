import {
  listConversations,
  getUsersByIds,
  setConversationMuted,
} from '../../api';
import { useEffect, useRef, useState } from 'react';
import type { Conversation, ConversationItem, SearchUser } from '../../types';
import type { ChatMessage } from '@chat/shared';
import { errorContext, logger } from '../../logger';

// GET /auth/users/by-ids takes at most this many ids per request
const USERS_PER_REQUEST = 100;

// Everyone in the list: the other person of each direct chat, and every
// group's members (for "Ann: hi", author names and "Ann is typing…")
function peopleIds(conversations: Conversation[]): string[] {
  const ids = new Set<string>();
  for (const c of conversations) {
    if (c.type === 'direct') ids.add(c.otherUserId);
    else c.memberIds.forEach((id) => ids.add(id));
  }
  return [...ids];
}

export function useConversations(token: string | null) {
  const [items, setItems] = useState<ConversationItem[] | null>(null); // null = not loaded yet
  // everyone the list mentions, by id (see peopleIds)
  const [people, setPeople] = useState<ReadonlyMap<string, SearchUser>>(
    new Map(),
  );
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const { conversations } = await listConversations(token!);
        if (cancelled) return;
        setError(null);

        if (!conversations.length) {
          setItems([]);
          return;
        }

        // in parts of 100 (the endpoint's limit), all at once
        const ids = peopleIds(conversations);
        const parts: string[][] = [];
        for (let i = 0; i < ids.length; i += USERS_PER_REQUEST) {
          parts.push(ids.slice(i, i + USERS_PER_REQUEST));
        }
        const pages = await Promise.all(
          parts.map((part) => getUsersByIds(token!, part)),
        );
        if (cancelled) return;

        const byId = new Map(
          pages.flatMap(({ users }) => users.map((u) => [u.id, u] as const)),
        );
        // merged, not replaced: keeps people loaded by loadPeople (former
        // members named in an open chat)
        setPeople((prev) => new Map([...prev, ...byId]));
        setItems(
          conversations.map((c) => ({
            conversation: c,
            user:
              c.type === 'direct' ? (byId.get(c.otherUserId) ?? null) : null,
          })),
        );
      } catch (err) {
        logger.warn('chat list load failed', errorContext(err));
        if (!cancelled) setError(`Couldn't load chats`);
      }
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  // a group has one more admin (the others stay admins)
  function onAdminChanged(conversationId: string, userId: string) {
    setItems(
      (prev) =>
        prev?.map((i) =>
          i.conversation.id === conversationId &&
          i.conversation.type === 'group' &&
          !i.conversation.removed &&
          !i.conversation.adminIds.includes(userId)
            ? {
                ...i,
                conversation: {
                  ...i.conversation,
                  adminIds: [...i.conversation.adminIds, userId],
                },
              }
            : i,
        ) ?? prev,
    );
  }

  // someone in a group is no longer an admin (still a member)
  function onAdminDismissed(conversationId: string, userId: string) {
    setItems(
      (prev) =>
        prev?.map((i) =>
          i.conversation.id === conversationId &&
          i.conversation.type === 'group'
            ? {
                ...i,
                conversation: {
                  ...i.conversation,
                  adminIds: i.conversation.adminIds.filter(
                    (id) => id !== userId,
                  ),
                },
              }
            : i,
        ) ?? prev,
    );
  }

  // a group got a new title (by its admin, maybe in another tab)
  // a chat was muted or unmuted (here, or live from another tab)
  function onMuted(conversationId: string, muted: boolean) {
    setItems(
      (prev) =>
        prev?.map((i) =>
          i.conversation.id === conversationId
            ? { ...i, conversation: { ...i.conversation, muted } }
            : i,
        ) ?? prev,
    );
  }

  // the mute button: shows the change at once, puts it back if the server
  // says no
  async function setMuted(conversationId: string, muted: boolean) {
    if (!token) return;
    onMuted(conversationId, muted);
    try {
      await setConversationMuted(token, conversationId, muted);
      logger.info('conversation mute set', { conversationId, muted });
    } catch (err) {
      onMuted(conversationId, !muted);
      logger.warn('conversation mute failed', {
        conversationId,
        ...errorContext(err),
      });
    }
  }

  function onRenamed(conversationId: string, title: string) {
    setItems(
      (prev) =>
        prev?.map((i) =>
          i.conversation.id === conversationId &&
          i.conversation.type === 'group'
            ? { ...i, conversation: { ...i.conversation, title } }
            : i,
        ) ?? prev,
    );
  }

  // a group's new photo (conversation.photo_changed, or your own upload);
  // null = removed
  function onPhotoChanged(conversationId: string, avatarUrl: string | null) {
    setItems(
      (prev) =>
        prev?.map((i) =>
          i.conversation.id === conversationId &&
          i.conversation.type === 'group'
            ? { ...i, conversation: { ...i.conversation, avatarUrl } }
            : i,
        ) ?? prev,
    );
  }

  // Names of people the list doesn't mention, e.g. someone who left a group
  // but still wrote messages in it (or appears in "Ann removed Bob"). Each
  // id is asked for once; unknown ones stay "Someone"
  const asked = useRef(new Set<string>());
  async function loadPeople(ids: string[]) {
    const missing = ids.filter(
      (id) => !people.has(id) && !asked.current.has(id),
    );
    if (!token || missing.length === 0) return;
    missing.forEach((id) => asked.current.add(id));
    try {
      const { users } = await getUsersByIds(
        token,
        missing.slice(0, USERS_PER_REQUEST),
      );
      setPeople(
        (prev) => new Map([...prev, ...users.map((u) => [u.id, u] as const)]),
      );
    } catch (err) {
      missing.forEach((id) => asked.current.delete(id)); // try again later
      logger.warn('loading names failed', errorContext(err));
    }
  }

  // fetch the list again: previews, unread counts, and chats that appeared
  // or went away (also after a reconnect: events were missed meanwhile)
  function refresh() {
    setReloadKey((k) => k + 1);
  }

  // you were added to a new group (or made one, in another tab): fetch the
  // list again, which also loads its members' names
  function onCreated() {
    refresh();
  }

  function onMessage(message: ChatMessage, countAsUnread: boolean) {
    if (!items) return; // first load still running: it will include this chat

    const known = items.some(
      (i) => i.conversation.id === message.conversationId,
    );
    if (!known) {
      setReloadKey((k) => k + 1); // new chat: fetch the list again
      return;
    }

    // known chat: new time and preview, moved to the top
    setItems((prev) => {
      if (!prev) return prev;
      const item = prev.find(
        (i) => i.conversation.id === message.conversationId,
      );
      if (!item) return prev;
      const updated = {
        ...item,
        conversation: {
          ...item.conversation,
          lastMessageAt: message.createdAt,
          lastMessage: {
            id: message.id,
            body: message.body,
            authorId: message.authorId,
            kind: message.kind,
            userIds: message.userIds,
          },
          unreadCount: countAsUnread
            ? Math.min(item.conversation.unreadCount + 1, 10)
            : item.conversation.unreadCount,
        },
      };
      return [updated, ...prev.filter((i) => i !== item)];
    });
  }

  // a message was edited: if it's its chat's last message, update the
  // preview text. Stays in place: an edit doesn't make the chat newer.
  function onMessageUpdated(message: ChatMessage) {
    setItems((prev) => {
      if (!prev) return prev;
      const item = prev.find(
        (i) => i.conversation.id === message.conversationId,
      );
      const last = item?.conversation.lastMessage;
      if (!item || !last || last.id !== message.id) return prev; // not the last one
      return prev.map((i) =>
        i === item
          ? {
              ...i,
              conversation: {
                ...i.conversation,
                lastMessage: { ...last, body: message.body },
              },
            }
          : i,
      );
    });
  }

  function onMessageDeleted(conversationId: string, messageId: string) {
    const item = items?.find((i) => i.conversation.id === conversationId);
    if (item?.conversation.lastMessage?.id === messageId) {
      setReloadKey((k) => k + 1);
    }
  }

  // the server saved my read pointer for this chat: badge back to 0
  function onRead(conversationId: string, upToId?: string) {
    const last = items?.find((i) => i.conversation.id === conversationId)
      ?.conversation.lastMessage;
    if (upToId && last && upToId < last.id) {
      setReloadKey((k) => k + 1);
      return;
    }

    setItems((prev) => {
      const item = prev?.find((i) => i.conversation.id === conversationId);
      if (!prev || !item || item.conversation.unreadCount === 0) return prev;
      return prev.map((i) =>
        i === item
          ? { ...i, conversation: { ...i.conversation, unreadCount: 0 } }
          : i,
      );
    });
  }

  // someone left a group, or its admin removed them (removed).
  // - you left: it's gone from your list
  // - you were removed: it stays, read-only: fetch the list (it says
  //   `removed` now)
  // - someone else: fetch the list (its members changed, and if the admin
  //   left, so did the admin)
  function onMemberLeft(
    conversationId: string,
    userId: string,
    myId: string,
    removed: boolean,
  ) {
    if (userId !== myId || removed) {
      setReloadKey((k) => k + 1);
      return;
    }
    setItems((prev) =>
      prev ? prev.filter((i) => i.conversation.id !== conversationId) : prev,
    );
  }

  const loading = items === null && !error;
  return {
    items,
    people,
    loading,
    error,
    onMessage,
    onMessageUpdated,
    onMessageDeleted,
    onRead,
    onCreated,
    onMemberLeft,
    onRenamed,
    onPhotoChanged,
    onAdminChanged,
    onAdminDismissed,
    onMuted,
    setMuted,
    loadPeople,
    refresh,
  };
}
