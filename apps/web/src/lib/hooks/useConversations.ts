import { listConversations, getUsersByIds } from '../api';
import { useState, useEffect } from 'react';
import type { Conversation, ConversationItem, SearchUser } from '../types';
import type { ChatMessage } from '@chat/shared';
import { errorContext, logger } from '../logger';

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
        setPeople(byId);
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

  // you were added to a new group (or made one, in another tab): fetch the
  // list again, which also loads its members' names
  function onCreated() {
    setReloadKey((k) => k + 1);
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

  // someone left a group. You: it's gone from your list. Someone else:
  // they're gone from its members
  function onMemberLeft(conversationId: string, userId: string, myId: string) {
    setItems((prev) => {
      if (!prev) return prev;
      if (userId === myId) {
        return prev.filter((i) => i.conversation.id !== conversationId);
      }
      return prev.map((i) =>
        i.conversation.id === conversationId && i.conversation.type === 'group'
          ? {
              ...i,
              conversation: {
                ...i.conversation,
                memberIds: i.conversation.memberIds.filter(
                  (id) => id !== userId,
                ),
              },
            }
          : i,
      );
    });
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
  };
}
