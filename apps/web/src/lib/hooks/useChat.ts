import { useEffect, useReducer, useRef, useState } from 'react';
import type { ChatMessage, MessageReaction, MessagesPage } from '@chat/shared';
import { PREFETCH_CACHE_MAX, PREFETCH_TTL_MS } from '@/constants';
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
  // a chat is opening: from the click until its first page (or an error,
  // or "no chat yet") — the message list shows a skeleton meanwhile
  const [loadingHistory, setLoadingHistory] = useState(false);

  // history paging: the cursor for the next older page (null = reached the start)
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  // how far the open chat's other members have read: { userId: message id }
  // (see MessagesPage.reads). For "Seen" / "Seen by"
  const [reads, setReads] = useState<Record<string, string>>({});
  // a ref as well: scroll events fire faster than re-renders, and the state
  // value inside this render's closure could still say "not loading"
  const loadingOlderRef = useRef(false);

  // +1 every time a chat is opened. A slow response compares the number it
  // started with: if a different chat was opened since, it's thrown away
  // instead of showing one person's messages in someone else's chat.
  const openSeq = useRef(0);

  // Newest pages fetched before a click (prefetch), by conversation id. The
  // promise itself is kept, so opening a chat whose prefetch is still on its
  // way waits for it instead of asking again. An entry is dropped when it's
  // older than PREFETCH_TTL_MS, when a live event changes that chat
  // (forget), or when its fetch fails
  const pageCache = useRef(
    new Map<string, { page: Promise<MessagesPage>; at: number }>(),
  );

  // another login (or logout): pages fetched for the previous one must go
  useEffect(() => {
    const cache = pageCache.current;
    return () => cache.clear();
  }, [token]);

  function cachedPage(conversationId: string): Promise<MessagesPage> | null {
    const entry = pageCache.current.get(conversationId);
    if (!entry) return null;
    if (Date.now() - entry.at > PREFETCH_TTL_MS) {
      pageCache.current.delete(conversationId);
      return null;
    }
    return entry.page;
  }

  // The pointer rests on a chat (or it's focused / touched): fetch its
  // newest page now, so clicking it shows messages at once. No-op when
  // it's already fetched (or on its way)
  function prefetch(conversationId: string) {
    if (!token || cachedPage(conversationId)) return;
    const page = getMessages(token, conversationId);
    // a failed prefetch is simply forgotten: opening the chat asks again
    page.catch(() => {
      if (pageCache.current.get(conversationId)?.page === page) {
        pageCache.current.delete(conversationId);
      }
    });
    pageCache.current.set(conversationId, { page, at: Date.now() });
    // keep it small: drop the oldest (a Map keeps insertion order)
    if (pageCache.current.size > PREFETCH_CACHE_MAX) {
      const oldest = pageCache.current.keys().next().value;
      if (oldest !== undefined) pageCache.current.delete(oldest);
    }
  }

  // A chat changed (a live event for it): its prefetched page is out of
  // date. No id: forget everything (after a reconnect, events were missed)
  function forget(conversationId?: string) {
    if (conversationId) pageCache.current.delete(conversationId);
    else pageCache.current.clear();
  }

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
    setLoadingHistory(true);
    dispatch({ type: 'cleared' }); // a different chat: drop the previous chat's bubbles
    setNextCursor(null);
    setReads({});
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
      // prefetched (hovered before the click): no request, often no wait
      const page = await (cachedPage(conversationId) ??
        getMessages(token, conversationId));
      if (seq !== openSeq.current) return;
      dispatch({ type: 'historyLoaded', messages: page.messages });
      setNextCursor(page.nextCursor);
      // live conversation.seen events that came while it loaded stay too
      setReads((prev) => newestReads(prev, page.reads));
    } catch (err) {
      if (seq !== openSeq.current) return;
      logger.warn('history load failed', {
        conversationId,
        ...errorContext(err),
      });
      setOpenError(errorText);
    } finally {
      // only for the chat still opening (a newer open has its own)
      if (seq === openSeq.current) setLoadingHistory(false);
    }
  }

  // open the direct chat with someone. `known`: its conversation, when the
  // caller has it (a chat list row): then there's no need to ask the server
  // whether one exists, and the messages are fetched right away
  async function selectUser(other: SearchUser, known?: DirectConversation) {
    if (!token) return;
    // this chat is already open: keep it as it is, no reload and no flicker.
    // (Unless it failed to load: then clicking again is a retry.)
    if (active?.type === 'direct' && active.user.id === other.id && !openError)
      return;
    const seq = startOpening();
    // their header right away (with the skeleton under it), not the previous
    // chat's while we ask. Sending meanwhile is fine: by toUserId, the
    // server finds the existing chat
    setActive({ type: 'direct', conversation: known ?? null, user: other });

    if (known) {
      await loadFirstPage(
        seq,
        known.id,
        `Couldn't load messages with ${nameOf(other)}`,
      );
      return;
    }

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
        setLoadingHistory(false);
        return; // nothing saved yet, so no history to load
      }
      logger.warn('open chat failed', {
        otherUserId: other.id,
        ...errorContext(error),
      });
      setActive(null);
      setOpenError(`Couldn't open a chat with ${nameOf(other)}`);
      setLoadingHistory(false);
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
      setReads((prev) => newestReads(prev, page.reads)); // reads missed too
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
    // replyToId: the message it answers. mentionIds: who it @mentions
    extra: { replyToId?: string; mentionIds?: string[] } = {},
  ) {
    if (!token) return;
    const startedAt = performance.now();
    try {
      const { message } = await sendMessage(token, {
        ...target,
        clientMsgId,
        body,
        ...extra,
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

  // replyTo: the message this one answers (its quote shows right away).
  // mentionIds: who it @mentions (groups)
  function send(body: string, replyTo?: UiMessage, mentionIds?: string[]) {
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
        ...(replyTo?.id && {
          replyTo: {
            id: replyTo.id,
            deleted: false,
            authorId: replyTo.authorId,
            body: replyTo.body,
          },
        }),
        ...(mentionIds?.length && { mentionIds }),
      },
    });

    deliver(targetOf(active), clientMsgId, body, {
      replyToId: replyTo?.id,
      mentionIds: mentionIds?.length ? mentionIds : undefined,
    });
  }

  function retry(clientMsgId: string) {
    const failed = messages.find((m) => m.clientMsgId === clientMsgId);
    if (!active || !failed) return;

    dispatch({ type: 'retrying', clientMsgId });
    logger.info('message retry', { clientMsgId });
    deliver(targetOf(active), clientMsgId, failed.body, {
      replyToId: failed.replyTo?.id,
      mentionIds: failed.mentionIds,
    });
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

  // mentionIds: who the new text @mentions (groups; missing = unchanged)
  async function edit(messageId: string, body: string, mentionIds?: string[]) {
    if (!token) return;
    try {
      const { message } = await editMessage(token, messageId, body, mentionIds);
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
    setReads({});
  }

  // socket conversation.seen: someone read the open chat up to messageId
  // (a read only moves forward; your own reads don't count)
  function applySeen(
    conversationId: string,
    userId: string,
    messageId: string,
  ) {
    if (active?.conversation?.id !== conversationId || userId === myId) return;
    setReads((prev) => newestReads(prev, { [userId]: messageId }));
  }

  return {
    active,
    close,
    messages,
    openError,
    loadingHistory,
    prefetch,
    forget,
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
    reads,
    applySeen,
  };
}

// Two sets of reads merged: for each person, the newer position (message
// ids are ULIDs: a later one sorts higher). The same object if nothing
// moved, so React skips the re-render
function newestReads(
  prev: Record<string, string>,
  next: Record<string, string> = {},
): Record<string, string> {
  let merged = prev;
  for (const [userId, messageId] of Object.entries(next)) {
    if ((prev[userId] ?? '') < messageId) {
      if (merged === prev) merged = { ...prev };
      merged[userId] = messageId;
    }
  }
  return merged;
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
