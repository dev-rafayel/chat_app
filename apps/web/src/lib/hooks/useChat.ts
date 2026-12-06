import { useState } from 'react';
import { getConversationWith, sendMessage } from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { toUiMessage } from '@/lib/messages';
import type { ActiveChat, SearchUser, UiMessage } from '@/lib/types';

// Everything about the open chat: which one it is, its messages, and
// sending. The page only lays things out.
//
// myId / token may be missing on the first renders (auth still loading);
// hooks can't be called conditionally, so the actions just do nothing then.
export function useChat(myId: string | undefined, token: string | null) {
  const [active, setActive] = useState<ActiveChat | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [openError, setOpenError] = useState<string | null>(null);

  // open a chat with someone from search: only READS; a conversation
  // is created by the first message, so a 404 just means "empty chat"
  async function selectUser(other: SearchUser) {
    if (!token) return;
    setOpenError(null);
    setMessages([]); // a different chat: drop the previous chat's bubbles

    try {
      const { conversation } = await getConversationWith(token, other.id);
      setActive({ conversation, user: other });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setActive({ conversation: null, user: other });
        return;
      }
      setActive(null);
      setOpenError(`Couldn't open a chat with ${other.displayName}`);
    }
  }

  // replace one bubble, found by clientMsgId. Functional update: the response
  // arrives later, and `messages` from this render may be out of date by then.
  function updateMessage(clientMsgId: string, next: (m: UiMessage) => UiMessage) {
    setMessages((prev) =>
      prev.map((m) => (m.clientMsgId === clientMsgId ? next(m) : m)),
    );
  }

  // Sends (or re-sends) one message. A retry reuses the same clientMsgId,
  // so the server returns the saved copy instead of storing a duplicate.
  async function deliver(toUserId: string, clientMsgId: string, body: string) {
    if (!token) return;
    try {
      const { message } = await sendMessage(token, { toUserId, clientMsgId, body });
      updateMessage(clientMsgId, () => toUiMessage(message));

      // the first message creates the conversation: remember it, but only if
      // this is still the open chat (the user may have switched meanwhile)
      setActive((prev) =>
        prev && prev.user.id === toUserId && !prev.conversation
          ? {
              ...prev,
              conversation: {
                id: message.conversationId,
                otherUserId: toUserId,
                lastMessageAt: message.createdAt,
                createdAt: message.createdAt,
              },
            }
          : prev,
      );
    } catch {
      updateMessage(clientMsgId, (m) => ({ ...m, status: 'failed' }));
    }
  }

  function send(body: string) {
    if (!active || !myId) return;
    const clientMsgId = crypto.randomUUID();

    // optimistic: show the bubble right away, before the server answers
    setMessages((prev) => [
      ...prev,
      {
        clientMsgId,
        body,
        authorId: myId,
        createdAt: new Date().toISOString(),
        status: 'sending',
      },
    ]);

    deliver(active.user.id, clientMsgId, body);
  }

  function retry(clientMsgId: string) {
    const failed = messages.find((m) => m.clientMsgId === clientMsgId);
    if (!active || !failed) return;

    updateMessage(clientMsgId, (m) => ({ ...m, status: 'sending' }));
    deliver(active.user.id, clientMsgId, failed.body);
  }

  return { active, messages, openError, selectUser, send, retry };
}
