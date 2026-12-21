import { create } from 'zustand';
import type {
  ChatMessage,
  DeleteScope,
  MessageReaction,
  MessagesPage,
} from '@chat/shared';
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
import { messagesReducer, pageConnects } from '@/lib/messages/messagesReducer';
import type { MessagesAction } from '@/lib/messages/types';
import { getAccessToken, getMyId } from '@/lib/session';
import type { GroupConversation, SearchUser, UiMessage } from '@/lib/types';
import { nameOf } from '@/lib/users';
import { PREFETCH_CACHE_MAX, PREFETCH_TTL_MS } from './constants';
import type { ActiveChat, DirectConversation, SendTarget } from './types';

// Everything about the open chat: which one it is, its messages, history
// and sending. The store holds the data; the functions below do the async
// work (API calls, errors, logging) and change it. How the message list
// changes lives in messagesReducer.
const initial = {
  active: null as ActiveChat | null,
  messages: [] as UiMessage[],
  openError: null as string | null,
  // a chat is opening: from the click until its first page (or an error,
  // or "no chat yet"); the message list shows a skeleton meanwhile
  loadingHistory: false,
  // the cursor for the next older page (null = reached the start)
  nextCursor: null as string | null,
  loadingOlder: false,
};

export const useChatStore = create(() => initial);
const { setState: set, getState: get } = useChatStore;

const dispatch = (action: MessagesAction) =>
  set((s) => ({ messages: messagesReducer(s.messages, action) }));

// +1 every time a chat is opened. A slow response compares the number it
// started with: if a different chat was opened since, it's thrown away
// instead of showing one person's messages in someone else's chat.
let openSeq = 0;

// Newest pages fetched before a click (prefetch), by conversation id. The
// promise itself is kept, so opening a chat whose prefetch is still on its
// way waits for it instead of asking again. An entry is dropped when it's
// older than PREFETCH_TTL_MS, when a live event changes that chat
// (forget), or when its fetch fails
const pageCache = new Map<
  string,
  { page: Promise<MessagesPage>; at: number }
>();

function cachedPage(conversationId: string): Promise<MessagesPage> | null {
  const entry = pageCache.get(conversationId);
  if (!entry) return null;
  if (Date.now() - entry.at > PREFETCH_TTL_MS) {
    pageCache.delete(conversationId);
    return null;
  }
  return entry.page;
}

// The pointer rests on a chat (or it's focused / touched): fetch its
// newest page now, so clicking it shows messages at once. No-op when
// it's already fetched (or on its way)
export function prefetch(conversationId: string) {
  const token = getAccessToken();
  if (!token || cachedPage(conversationId)) return;
  const page = getMessages(token, conversationId);
  // a failed prefetch is simply forgotten: opening the chat asks again
  page.catch(() => {
    if (pageCache.get(conversationId)?.page === page)
      pageCache.delete(conversationId);
  });
  pageCache.set(conversationId, { page, at: Date.now() });
  // keep it small: drop the oldest (a Map keeps insertion order)
  if (pageCache.size > PREFETCH_CACHE_MAX) {
    const oldest = pageCache.keys().next().value;
    if (oldest !== undefined) pageCache.delete(oldest);
  }
}

// A chat changed (a live event for it): its prefetched page is out of
// date. No id: forget everything (after a reconnect, events were missed)
export function forget(conversationId?: string) {
  if (conversationId) pageCache.delete(conversationId);
  else pageCache.clear();
}

// a different chat is opening: forget the previous one's messages and
// paging. Returns this open's number (see openSeq)
function startOpening(active: ActiveChat): number {
  set({
    active,
    messages: [], // a different chat: drop the previous chat's bubbles
    openError: null,
    loadingHistory: true,
    nextCursor: null,
    loadingOlder: false,
  });
  return ++openSeq;
}

// the newest page of a chat that was just opened. If only this fails, the
// chat stays open (you can still send), it just shows an error.
async function loadFirstPage(
  seq: number,
  conversationId: string,
  errorText: string,
) {
  const token = getAccessToken();
  if (!token) return;
  try {
    // prefetched (hovered before the click): no request, often no wait
    const page = await (cachedPage(conversationId) ??
      getMessages(token, conversationId));
    if (seq !== openSeq) return;
    dispatch({ type: 'historyLoaded', messages: page.messages });
    set({ nextCursor: page.nextCursor });
  } catch (err) {
    if (seq !== openSeq) return;
    logger.warn('history load failed', {
      conversationId,
      ...errorContext(err),
    });
    set({ openError: errorText });
  } finally {
    // only for the chat still opening (a newer open has its own)
    if (seq === openSeq) set({ loadingHistory: false });
  }
}

// open the direct chat with someone. `known`: its conversation, when the
// caller has it (a chat list row): then there's no need to ask the server
// whether one exists, and the messages are fetched right away
export async function selectUser(
  other: SearchUser,
  known?: DirectConversation,
) {
  const token = getAccessToken();
  const { active, openError } = get();
  if (!token) return;
  // this chat is already open: keep it as it is, no reload and no flicker.
  // (Unless it failed to load: then clicking again is a retry.)
  if (active?.type === 'direct' && active.user.id === other.id && !openError)
    return;
  // their header right away (with the skeleton under it), not the previous
  // chat's while we ask. Sending meanwhile is fine: by toUserId, the
  // server finds the existing chat
  const seq = startOpening({
    type: 'direct',
    conversation: known ?? null,
    user: other,
  });
  const errorText = `Couldn't load messages with ${nameOf(other)}`;
  if (known) return loadFirstPage(seq, known.id, errorText);

  // 1. does a conversation exist? (only READS; a 404 means "empty chat",
  //    the first message creates it)
  try {
    const { conversation } = await getConversationWith(token, other.id);
    if (seq !== openSeq) return;
    // /with/:userId only finds direct chats
    if (conversation.type !== 'direct') throw new Error('not a direct chat');
    set({ active: { type: 'direct', conversation, user: other } });
    // 2. its newest page of messages
    await loadFirstPage(seq, conversation.id, errorText);
  } catch (error) {
    if (seq !== openSeq) return;
    set({ loadingHistory: false });
    if (error instanceof ApiError && error.status === 404) return; // nothing saved yet
    logger.warn('open chat failed', {
      otherUserId: other.id,
      ...errorContext(error),
    });
    set({
      active: null,
      openError: `Couldn't open a chat with ${nameOf(other)}`,
    });
  }
}

// open a group (from the chat list: it's always saved already)
export async function selectGroup(conversation: GroupConversation) {
  const { active, openError } = get();
  if (active?.conversation?.id === conversation.id && !openError) return;
  const seq = startOpening({ type: 'group', conversation });
  await loadFirstPage(
    seq,
    conversation.id,
    `Couldn't load messages in ${conversation.title}`,
  );
}

// the page before the oldest message shown; called when scrolling up.
// get() is always the newest state: two scroll events in a row see
// loadingOlder at once
export async function loadOlder() {
  const token = getAccessToken();
  const { active, nextCursor, loadingOlder } = get();
  const conversationId = active?.conversation?.id;
  if (!token || !conversationId || !nextCursor || loadingOlder) return;
  const seq = openSeq;
  set({ loadingOlder: true });
  try {
    const page = await getMessages(token, conversationId, nextCursor);
    if (seq !== openSeq) return;
    dispatch({ type: 'olderLoaded', messages: page.messages });
    set({ nextCursor: page.nextCursor });
  } catch (err) {
    logger.warn('older messages failed', {
      conversationId,
      ...errorContext(err),
    });
    // keep the cursor: scrolling up again retries
  } finally {
    if (seq === openSeq) set({ loadingOlder: false });
  }
}

// After a reconnect: fetch the open chat's newest page again and merge it
// in, so messages, edits, reactions and deletes sent while the socket was
// down show up. If more than a page was missed, the page replaces what's
// on screen and paging starts over from it.
export async function catchUp() {
  const token = getAccessToken();
  const conversationId = get().active?.conversation?.id;
  if (!token || !conversationId) return; // nothing open, or a new empty DM
  const seq = openSeq;
  try {
    const page = await getMessages(token, conversationId);
    if (seq !== openSeq) return; // another chat was opened meanwhile
    const complete = page.nextCursor === null;
    const replace = !pageConnects(get().messages, page.messages, complete);
    if (replace) {
      // like opening it again: an older page still loading is thrown away
      // (it would land above a hole), and "load older" starts from here
      openSeq += 1;
      set({ loadingOlder: false, nextCursor: page.nextCursor });
    }
    dispatch({ type: 'caughtUp', messages: page.messages, replace });
  } catch (err) {
    // the chat still works; the next reconnect (or reopening it) retries
    logger.warn('catch-up failed', { conversationId, ...errorContext(err) });
  }
}

function targetOf(active: ActiveChat): SendTarget {
  // checking `type` first: TypeScript narrows a union by its `type`, not by
  // whether `conversation` is null
  if (active.type === 'direct' && !active.conversation)
    return { toUserId: active.user.id };
  return { conversationId: active.conversation!.id };
}

// The first message of a direct chat created it: remember it, but only if
// that's still the open chat (the user may have switched meanwhile)
function saved(message: ChatMessage, otherUserId: string) {
  const { active } = get();
  if (
    active?.type !== 'direct' ||
    active.user.id !== otherUserId ||
    active.conversation
  )
    return;
  set({
    active: {
      ...active,
      conversation: newDirectConversation(message, otherUserId),
    },
  });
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
  const token = getAccessToken();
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
    if ('toUserId' in target) saved(message, target.toUserId);
  } catch (err) {
    // 403 = the server won't take it (blocked): retrying can't help
    const rejected = err instanceof ApiError && err.status === 403;
    dispatch({ type: 'failed', clientMsgId, rejected });
    logger.warn('message send failed', { clientMsgId, ...errorContext(err) });
  }
}

// replyTo: the message this one answers (its quote shows right away).
// mentionIds: who it @mentions (groups)
export function send(body: string, replyTo?: UiMessage, mentionIds?: string[]) {
  const { active } = get();
  const myId = getMyId();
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

  void deliver(targetOf(active), clientMsgId, body, {
    replyToId: replyTo?.id,
    mentionIds: mentionIds?.length ? mentionIds : undefined,
  });
}

export function retry(clientMsgId: string) {
  const { active, messages } = get();
  const failed = messages.find((m) => m.clientMsgId === clientMsgId);
  if (!active || !failed) return;
  dispatch({ type: 'retrying', clientMsgId });
  logger.info('message retry', { clientMsgId });
  void deliver(targetOf(active), clientMsgId, failed.body, {
    replyToId: failed.replyTo?.id,
    mentionIds: failed.mentionIds,
  });
}

// for the socket events (message.updated / .reactions / .deleted)
export const applyEdit = (message: ChatMessage) =>
  dispatch({ type: 'edited', message });
export const applyReactions = (
  messageId: string,
  reactions: MessageReaction[],
) => dispatch({ type: 'reactionsChanged', messageId, reactions });
export const applyDelete = (messageId: string) =>
  dispatch({ type: 'deleted', messageId });

export async function react(message: UiMessage, emoji: string) {
  const token = getAccessToken();
  if (!token || !message.id) return;
  const messageId = message.id;
  const mine = message.reactions.find((r) => r.userId === getMyId())?.emoji;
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
export async function edit(
  messageId: string,
  body: string,
  mentionIds?: string[],
) {
  const token = getAccessToken();
  if (!token) return;
  try {
    const { message } = await editMessage(token, messageId, body, mentionIds);
    applyEdit(message);
    logger.info('message edited', { messageId });
  } catch (err) {
    logger.warn('message edit failed', { messageId, ...errorContext(err) });
    set({ openError: "Couldn't edit the message" });
  }
}

// "Delete for everyone" / "Delete for me": either way it leaves this chat
// at once (the live message.deleted event then updates the list's preview)
export async function remove(messageId: string, scope: DeleteScope) {
  const token = getAccessToken();
  if (!token) return;
  try {
    await deleteMessage(token, messageId, scope);
    applyDelete(messageId);
    logger.info('message deleted', { messageId, scope });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      applyDelete(messageId); // already gone (deleted in another tab?)
      logger.info('message delete: already gone', { messageId });
      return;
    }
    logger.warn('message delete failed', { messageId, ...errorContext(error) });
    set({ openError: "Couldn't delete the message" });
  }
}

// a new message (message.created): added if it's in the open chat
export function receive(message: ChatMessage) {
  const { active } = get();
  const myId = getMyId();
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
  if (active.type === 'direct') saved(message, active.user.id);
}

// the open chat is gone (you left the group): show the empty state
export function close(conversationId: string) {
  if (get().active?.conversation?.id !== conversationId) return;
  openSeq++; // a page still loading for it is thrown away
  set({ active: null, messages: [], nextCursor: null });
}

// the phone layout's ← in the chat header: back to the list, whatever is
// open (also a direct chat that has no id yet)
export function closeActive() {
  openSeq++;
  set({ active: null, messages: [], nextCursor: null, openError: null });
}

// logout: nothing of this login may stay (a response still on its way is
// thrown away too)
export function resetChat() {
  openSeq++;
  pageCache.clear();
  set(initial);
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
    muted: false, // brand new: nobody muted it yet
    pinnedAt: null, // …or pinned it
    lastMessage: {
      id: message.id,
      body: message.body,
      authorId: message.authorId,
      kind: 'text', // a direct chat's first message
    },
    unreadCount: 0,
  };
}
