import { useRef, useState } from 'react';
import type { ChatMessage, MessageReaction } from '@chat/shared';
import {
  deleteMessage,
  editMessage,
  getConversationWith,
  getMessages,
  removeReaction,
  sendMessage,
  setReaction,
} from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { errorContext, logger } from '@/lib/logger';
import { toUiMessage } from '@/lib/messages';
import type { ActiveChat, SearchUser, UiMessage } from '@/lib/types';
import { nameOf } from '@/lib/users';

// server messages not already in `known` (matched by clientMsgId, which is
// how a pending bubble and its saved copy are recognised as the same message)
function onlyNew(page: ChatMessage[], known: UiMessage[]): UiMessage[] {
  const seen = new Set(known.map((m) => m.clientMsgId));
  return page.filter((m) => !seen.has(m.clientMsgId)).map(toUiMessage);
}

// Everything about the open chat: which one it is, its messages, history
// and sending. The page only lays things out.
//
// myId / token may be missing on the first renders (auth still loading);
// hooks can't be called conditionally, so the actions just do nothing then.
export function useChat(myId: string | undefined, token: string | null) {
  const [active, setActive] = useState<ActiveChat | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [openError, setOpenError] = useState<string | null>(null);

  // history paging: the cursor for the next older page (null = reached the start)
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  // a ref as well: scroll events fire faster than re-renders, and the state
  // value inside this render's closure could still say "not loading"
  const loadingOlderRef = useRef(false);

  // +1 every time a chat is opened. A slow response compares the number it
  // started with: if a different chat was opened since, it's thrown away
  // instead of showing one person's messages in someone else's chat.
  const openSeq = useRef(0);

  async function selectUser(other: SearchUser) {
    if (!token) return;
    // this chat is already open: keep it as it is, no reload and no flicker.
    // (Unless it failed to load: then clicking again is a retry.)
    if (active?.user.id === other.id && !openError) return;
    const seq = ++openSeq.current;

    setOpenError(null);
    setMessages([]); // a different chat: drop the previous chat's bubbles
    setNextCursor(null);
    loadingOlderRef.current = false;
    setLoadingOlder(false);

    // 1. does a conversation exist? (only READS; a 404 means "empty chat",
    //    the first message creates it)
    let conversationId: string;
    try {
      const { conversation } = await getConversationWith(token, other.id);
      if (seq !== openSeq.current) return;
      setActive({ conversation, user: other });
      conversationId = conversation.id;
    } catch (error) {
      if (seq !== openSeq.current) return;
      if (error instanceof ApiError && error.status === 404) {
        setActive({ conversation: null, user: other });
        return; // nothing saved yet, so no history to load
      }
      logger.warn('open chat failed', {
        otherUserId: other.id,
        ...errorContext(error),
      });
      setActive(null);
      setOpenError(`Couldn't open a chat with ${nameOf(other)}`);
      return;
    }

    // 2. its newest page of messages. Separate try: if only this fails,
    //    the chat stays open (you can still send), it just shows an error.
    try {
      const page = await getMessages(token, conversationId);
      if (seq !== openSeq.current) return;
      // history first, then anything sent while the page was loading
      // (unless the page already contains it)
      setMessages((prev) => {
        const history = page.messages.map(toUiMessage);
        const inHistory = new Set(history.map((m) => m.clientMsgId));
        return [
          ...history,
          ...prev.filter((m) => !inHistory.has(m.clientMsgId)),
        ];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (seq !== openSeq.current) return;
      logger.warn('history load failed', {
        conversationId,
        ...errorContext(err),
      });
      setOpenError(`Couldn't load messages with ${nameOf(other)}`);
    }
  }

  // the page before the oldest message shown; called when scrolling up
  async function loadOlder() {
    const conversationId = active?.conversation?.id;
    if (!token || !conversationId || !nextCursor || loadingOlderRef.current) {
      return;
    }
    const seq = openSeq.current;
    loadingOlderRef.current = true;
    setLoadingOlder(true);

    try {
      const page = await getMessages(token, conversationId, nextCursor);
      if (seq !== openSeq.current) return;
      setMessages((prev) => [...onlyNew(page.messages, prev), ...prev]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      logger.warn('older messages failed', {
        conversationId,
        ...errorContext(err),
      });
      // keep the cursor: scrolling up again retries
    } finally {
      if (seq === openSeq.current) {
        loadingOlderRef.current = false;
        setLoadingOlder(false);
      }
    }
  }

  // replace one bubble, found by clientMsgId. Functional update: the response
  // arrives later, and `messages` from this render may be out of date by then.
  function updateMessage(
    clientMsgId: string,
    next: (m: UiMessage) => UiMessage,
  ) {
    setMessages((prev) =>
      prev.map((m) => (m.clientMsgId === clientMsgId ? next(m) : m)),
    );
  }

  // Sends (or re-sends) one message. A retry reuses the same clientMsgId,
  // so the server returns the saved copy instead of storing a duplicate.
  async function deliver(toUserId: string, clientMsgId: string, body: string) {
    if (!token) return;
    const startedAt = performance.now();
    try {
      const { message } = await sendMessage(token, {
        toUserId,
        clientMsgId,
        body,
      });
      updateMessage(clientMsgId, () => toUiMessage(message));
      // ids only, never the text. ms = how long the user saw "sending"
      logger.info('message sent', {
        messageId: message.id,
        conversationId: message.conversationId,
        ms: Math.round(performance.now() - startedAt),
      });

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
                lastMessage: {
                  id: message.id,
                  body: message.body,
                  authorId: message.authorId,
                },
                unreadCount: 0, // the open chat so nothing unread
              },
            }
          : prev,
      );
    } catch (err) {
      updateMessage(clientMsgId, (m) => ({ ...m, status: 'failed' }));
      logger.warn('message send failed', { clientMsgId, ...errorContext(err) });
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
        editedAt: null,
        status: 'sending',
        reactions: [],
      },
    ]);

    deliver(active.user.id, clientMsgId, body);
  }

  function retry(clientMsgId: string) {
    const failed = messages.find((m) => m.clientMsgId === clientMsgId);
    if (!active || !failed) return;

    updateMessage(clientMsgId, (m) => ({ ...m, status: 'sending' }));
    logger.info('message retry', { clientMsgId });
    deliver(active.user.id, clientMsgId, failed.body);
  }

  // an edited message (from PATCH, or the socket's message.updated): replace
  // the one with this id. Only replaces, never adds: an edit of a message
  // that isn't on screen (another chat, not loaded yet) changes nothing.
  function applyEdit(message: ChatMessage) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === message.id
          ? { ...toUiMessage(message), reactions: m.reactions }
          : m,
      ),
    );
  }

  function applyReactions(messageId: string, reactions: MessageReaction[]) {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, reactions } : m)),
    );
  }

  async function react(message: UiMessage, emoji: string) {
    if (!token || !message.id) return;

    const messageId = message.id;
    const mine = message.reactions.find((r) => r.userId === myId)?.emoji;
    try {
      const { reactions } =
        mine === emoji
          ? await removeReaction(token, messageId)
          : await setReaction(token, messageId, emoji);
      applyReactions(messageId, reactions);
    } catch (error) {
      logger.warn('reaction failed', { messageId, ...errorContext(error) });
    }
  }

  async function edit(messageId: string, body: string) {
    if (!token) return;
    try {
      const { message } = await editMessage(token, messageId, body);
      applyEdit(message);
      logger.info('message edited', { messageId });
    } catch (err) {
      logger.warn('message edit failed', { messageId, ...errorContext(err) });
      setOpenError("Couldn't edit the message");
    }
  }

  function applyDelete(messageId: string) {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }

  async function remove(messageId: string) {
    if (!token) return;
    try {
      await deleteMessage(token, messageId);
      applyDelete(messageId);
      logger.info('message deleted', { messageId });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        applyDelete(messageId); // already gone (deleted in another tab?)
        logger.info('message delete: already gone', { messageId });
        return;
      }
      logger.warn('message delete failed', {
        messageId,
        ...errorContext(error),
      });
      setOpenError("Couldn't delete the message");
    }
  }

  function receive(message: ChatMessage) {
    if (!active) return;

    const openId = active.conversation?.id;
    const isOpenChat = openId
      ? message.conversationId === openId
      : message.authorId === active.user.id;

    if (!isOpenChat) return;

    // debug: one per incoming message (and per echo of my own)
    logger.debug('message received', {
      messageId: message.id,
      conversationId: message.conversationId,
      mine: message.authorId === myId,
    });

    setMessages(
      (prev) =>
        prev.some((m) => m.clientMsgId === message.clientMsgId)
          ? prev.map((m) =>
              m.clientMsgId === message.clientMsgId ? toUiMessage(message) : m,
            ) // replace
          : [...prev, toUiMessage(message)], // add
    );

    if (!active.conversation) {
      setActive({
        ...active,
        conversation: {
          id: message.conversationId,
          otherUserId: active.user.id,
          lastMessageAt: message.createdAt,
          createdAt: message.createdAt,
          lastMessage: {
            id: message.id,
            body: message.body,
            authorId: message.authorId,
          },
          unreadCount: 0, // the open chat: nothing unread
        },
      });
    }
  }

  return {
    active,
    messages,
    openError,
    hasOlder: nextCursor !== null,
    loadingOlder,
    selectUser,
    loadOlder,
    send,
    receive,
    retry,
    edit,
    applyEdit,
    remove,
    applyDelete,
    applyReactions,
    react,
  };
}
