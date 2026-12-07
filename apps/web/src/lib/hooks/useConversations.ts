import { listConversations, getUsersByIds } from '../api';
import { useState, useEffect } from 'react';
import { ConversationItem } from '../types';

export function useConversations(token: string | null) {
  const [items, setItems] = useState<ConversationItem[] | null>(null); // null = not loaded yet
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function load() {
      try {
        const { conversations } = await listConversations(token!);
        if (cancelled) return;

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
      } catch {
        if (!cancelled) setError(`Couldn't load chats`);
      }
    }
    load();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loading = items === null && !error;
  return { items, loading, error };
}
