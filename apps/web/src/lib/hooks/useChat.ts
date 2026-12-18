import { useEffect, useReducer, useRef, useState } from 'react';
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
import { messagesReducer, pageConnects } from '@/lib/messagesReducer';
import type {
  ActiveChat,
  DirectConversation,
  GroupConversation,
  SearchUser,
  UiMessage,
} from '@/lib/types';
import { nameOf } from '@/lib/users';

// where a message goes: a person (the first message of a direct chat,
// which creates it), or a chat that exists (every group, and a direct chat
// after its first message)
type SendTarget = { toUserId: string } | { conversationId: string };

function targetOf(active: ActiveChat): SendTarget {
  // checking `type` first: TypeScript narrows a union by its `type`, not by
  // whether `conversation` is null
  if (active.type === 'direct' && !active.conversation) {
    return { toUserId: active.user.id };
  }
  return { conversationId: active.conversation!.id };
}

// Everything about the open chat: which one it is, its messages, history
// and sending. The page only lays things out.
// How the message list changes lives in messagesReducer: this hook does the
// async work (API calls, errors, logging), then dispatches what happened.
//
// myId / token may be missing on the first renders (auth still loading);
// hooks can't be called conditionally, so the actions just do nothing then.
export function useChat(myId: string | undefined, token: string | null) {
  const [active, setActive] = useState<ActiveChat | null>(null);
  const [messages, dispatch] = useReducer(messagesReducer, []);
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

  // the messages as of the last render, for code that runs after an await
  // (this render's `messages` may be old by then)
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  });

  // a different chat is opening: forget the previous one's messages and
  // paging. Returns this open's number (see openSeq)
  function startOpening(): number {
    const seq = ++openSeq.current;
    setOpenError(null);
    dispatch({ type: 'cleared' }); // a different chat: drop the previous chat's bubbles
    setNextCursor(null);
    loadingOlderRef.current = false;
    setLoadingOlder(false);
    return seq;
  }

  // the newest page of a chat that was just opened. If only this fails, the
  // chat stays open (you can still send), it just shows an error.
  async function loadFirstPage(
    seq: number,
    conversationId: string,
    errorText: string,
  ) {
    if (!token) return;
    try {
      const page = await getMessages(token, conversationId);
      if (seq !== openSeq.current) return;
      dispatch({ type: 'historyLoaded', messages: page.messages });
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (seq !== openSeq.current) return;
      logger.warn('history load failed', {
        conversationId,
        ...errorContext(err),
      });
      setOpenError(errorText);
    }
  }

  // open the direct chat with someone
  async function selectUser(other: SearchUser) {
    if (!token) return;
    // this chat is already open: keep it as it is, no reload and no flicker.
    // (Unless it failed to load: then clicking again is a retry.)
    if (active?.type === 'direct' && active.user.id === other.id && !openError)
      return;
    const seq = startOpening();

    // 1. does a conversation exist? (only READS; a 404 means "empty chat",
    //    the first message creates it)
    let conversation: DirectConversation;
    try {
      const found = (await getConversationWith(token, other.id)).conversation;
      if (seq !== openSeq.current) return;
      // /with/:userId only finds direct chats
      if (found.type !== 'direct') throw new Error('not a direct chat');
      conversation = found;
      setActive({ type: 'direct', conversation, user: other });
    } catch (error) {
      if (seq !== openSeq.current) return;
      if (error instanceof ApiError && error.status === 404) {
        setActive({ type: 'direct', conversation: null, user: other });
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

    // 2. its newest page of messages
    await loadFirstPage(
      seq,
      conversation.id,
      `Couldn't load messages with ${nameOf(other)}`,
    );
  }

  // open a group (from the chat list: it's always saved already)
  async function selectGroup(conversation: GroupConversation) {
    if (active?.conversation?.id === conversation.id && !openError) return;
    const seq = startOpening();
    setActive({ type: 'group', conversation });
    await loadFirstPage(
      seq,
      conversation.id,
      `Couldn't load messages in ${conversation.title}`,
    );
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
      dispatch({ type: 'olderLoaded', messages: page.messages });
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

  // After a reconnect: fetch the open chat's newest page again and merge it
  // in, so messages, edits, reactions and deletes sent while the socket was
  // down show up. If more than a page was missed, the page replaces what's
  // on screen and paging starts over from it.
  async function catchUp() {
    const conversationId = active?.conversation?.id;
    if (!token || !conversationId) return; // nothing open, or a new empty DM
    const seq = openSeq.current;

    try {
      const page = await getMessages(token, conversationId);
      if (seq !== openSeq.current) return; // another chat was opened meanwhile

      const complete = page.nextCursor === null;
      const replace = !pageConnects(
        messagesRef.current,
        page.messages,
        complete,
      );
      if (replace) {
        // like opening it again: an older page still loading is thrown away
        // (it would land above a hole), and "load older" starts from here
        openSeq.current += 1;
        loadingOlderRef.current = false;
        setLoadingOlder(false);
        setNextCursor(page.nextCursor);
      }
      dispatch({ type: 'caughtUp', messages: page.messages, replace });
    } catch (err) {
      // the chat still works; the next reconnect (or reopening it) retries
      logger.warn('catch-up failed', { conversationId, ...errorContext(err) });
    }
  }

  // Sends (or re-sends) one message. A retry reuses the same clientMsgId,
  // so the server returns the saved copy instead of storing a duplicate.
  async function deliver(
    target: SendTarget,
    clientMsgId: string,
    body: string,
  ) {
    if (!token) return;
    const startedAt = performance.now();
    try {
      const { message } = await sendMessage(token, {
        ...target,
        clientMsgId,
        body,
      });
      dispatch({ type: 'sent', clientMsgId, message });
      // ids only, never the text. ms = how long the user saw "sending"
      logger.info('message sent', {
        messageId: message.id,
        conversationId: message.conversationId,
        ms: Math.round(performance.now() - startedAt),
      });

      // the first message of a direct chat creates it: remember it, but only
      // if this is still the open chat (the user may have switched meanwhile)
      if ('toUserId' in target) {
        const { toUserId } = target;
        setActive((prev) =>
          prev?.type === 'direct' &&
          prev.user.id === toUserId &&
          !prev.conversation
            ? {
                ...prev,
                conversation: newDirectConversation(message, toUserId),
              }
            : prev,
        );
      }
    } catch (err) {
      // 403 = the server won't take it (blocked): retrying can't help
      const rejected = err instanceof ApiError && err.status === 403;
      dispatch({ type: 'failed', clientMsgId, rejected });
      logger.warn('message send failed', { clientMsgId, ...errorContext(err) });
    }
  }

  function send(body: string) {
    if (!active || !myId) return;
    const clientMsgId = crypto.randomUUID();

    // optimistic: show the bubble right away, before the server answers
    dispatch({
      type: 'sending',
      message: {
        clientMsgId,
        kind: 'text',
        body,
        authorId: myId,
        createdAt: new Date().toISOString(),
        editedAt: null,
        status: 'sending',
        reactions: [],
      },
    });

    deliver(targetOf(active), clientMsgId, body);
  }

  function retry(clientMsgId: string) {
    const failed = messages.find((m) => m.clientMsgId === clientMsgId);
    if (!active || !failed) return;

    dispatch({ type: 'retrying', clientMsgId });
    logger.info('message retry', { clientMsgId });
    deliver(targetOf(active), clientMsgId, failed.body);
  }

  // for the socket events in page.tsx (message.updated / .reactions / .deleted)
  function applyEdit(message: ChatMessage) {
    dispatch({ type: 'edited', message });
  }

  function applyReactions(messageId: string, reactions: MessageReaction[]) {
    dispatch({ type: 'reactionsChanged', messageId, reactions });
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
    dispatch({ type: 'deleted', messageId });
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

    // a saved chat: match by id. A direct chat not saved yet: its first
    // message (from them, or from me in another tab) creates it
    const openId = active.conversation?.id;
    const isOpenChat = openId
      ? message.conversationId === openId
      : active.type === 'direct' &&
        (message.authorId === active.user.id || message.authorId === myId);

    if (!isOpenChat) return;

    // debug: one per incoming message (and per echo of my own)
    logger.debug('message received', {
      messageId: message.id,
      conversationId: message.conversationId,
      mine: message.authorId === myId,
    });

    dispatch({ type: 'received', message });

    if (active.type === 'direct' && !active.conversation) {
      setActive({
        ...active,
        conversation: newDirectConversation(message, active.user.id),
      });
    }
  }

  // the open chat is gone (you left the group): show the empty state
  function close(conversationId: string) {
    if (active?.conversation?.id !== conversationId) return;
    openSeq.current++; // a page still loading for it is thrown away
    setActive(null);
    dispatch({ type: 'cleared' });
    setNextCursor(null);
  }

  return {
    active,
    close,
    messages,
    openError,
    hasOlder: nextCursor !== null,
    loadingOlder,
    selectUser,
    selectGroup,
    loadOlder,
    catchUp,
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

// the direct chat its first message just created (the open chat: nothing
// unread in it)
function newDirectConversation(
  message: ChatMessage,
  otherUserId: string,
): DirectConversation {
  return {
    type: 'direct',
    id: message.conversationId,
    otherUserId,
    lastMessageAt: message.createdAt,
    createdAt: message.createdAt,
    lastMessage: {
      id: message.id,
      body: message.body,
      authorId: message.authorId,
      kind: 'text', // a direct chat's first message
    },
    unreadCount: 0,
  };
}
