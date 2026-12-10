import { listConversations, getUsersByIds } from '../api';
import { useState, useEffect } from 'react';
import type { ConversationItem } from '../types';
import type { ChatMessage } from '@chat/shared';
import { errorContext, logger } from '../logger';

export function useConversations(token: string | null) {
  const [items, setItems] = useState<ConversationItem[] | null>(null); // null = not loaded yet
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

        const otherUserIds = conversations.map((c) => c.otherUserId);
        const { users } = await getUsersByIds(token!, otherUserIds);
        if (cancelled) return;

        const byId = new Map(users.map((u) => [u.id, u]));

        setItems(
          conversations.map((c) => ({
            conversation: c,
            user: byId.get(c.otherUserId) ?? null,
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

  const loading = items === null && !error;
  return {
    items,
    loading,
    error,
    onMessage,
    onMessageUpdated,
    onMessageDeleted,
    onRead,
  };
}
