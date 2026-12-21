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
import {
  PREFETCH_CACHE_MAX,
  PREFETCH_TTL_MS,
  RECENT_CHATS_MAX,
} from './constants';
import type { ActiveChat, DirectConversation, SendTarget } from './types';

// Everything about the open chat: which one it is, its messages, history
// and sending. The store holds the data; the functions below do the async
// work (API calls, errors, logging) and change it. How the message list
// changes lives in messagesReducer.
const initial = {
  active: null as ActiveChat | null,
  messages: [] as UiMessage[],
  // something went wrong outside the message list (opening a chat, an
  // edit, a delete): a dismissible notice in the sidebar
  openError: null as string | null,
  // the open chat's first page failed: the message list shows "Couldn't
  // load messages" with Try again (retryHistory) instead of the messages
  historyFailed: false,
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

// Chats opened before and left, by conversation id (the Map's order: the
// least recently left first). No timer: they stay until the page is closed
// or you log out. Reopening one shows its messages at once, then its newest
// page is fetched and merged in (loadFirstPage). Meanwhile live edits,
// deletes and reactions update them too (applyEdit, …); new messages come
// with that newest page. Leaving or deleting the chat drops it (close)
const recentChats = new Map<
  string,
  { messages: UiMessage[]; nextCursor: string | null }
>();

// the open chat is being left: keep what it shows (saved messages only: a
// "sending" one would never hear back, a failed one can't be retried there)
function keepRecent() {
  const { active, messages, nextCursor, loadingHistory } = get();
  const id = active?.conversation?.id;
  if (!id || loadingHistory) return;
  const kept = messages.filter((m) => m.status === 'sent');
  if (kept.length === 0) return;
  recentChats.delete(id); // set again below: now the most recent
  recentChats.set(id, { messages: kept, nextCursor });
  if (recentChats.size > RECENT_CHATS_MAX) {
    const oldest = recentChats.keys().next().value;
    if (oldest !== undefined) recentChats.delete(oldest);
  }
}

// a live event for messages that may be in a kept chat
function updateRecent(action: MessagesAction, conversationId?: string) {
  for (const [id, chat] of recentChats) {
    if (conversationId && id !== conversationId) continue;
    recentChats.set(id, {
      ...chat,
      messages: messagesReducer(chat.messages, action),
    });
  }
}

// a different chat is opening: forget the previous one's messages and
// paging (kept in recentChats). Returns this open's number (see openSeq)
function startOpening(active: ActiveChat): number {
  keepRecent();
  set({
    active,
    messages: [], // a different chat: drop the previous chat's bubbles
    openError: null,
    historyFailed: false,
    loadingHistory: true,
    nextCursor: null,
    loadingOlder: false,
  });
  return ++openSeq;
}

// the newest page of a chat that was just opened. If only this fails, the
// chat stays open (you can still send); the list offers Try again.
async function loadFirstPage(seq: number, conversationId: string) {
  const token = getAccessToken();
  if (!token) return;
  // opened before: its messages right away (no skeleton), then the newest
  // page in the background, merged in like after a reconnect
  const recent = recentChats.get(conversationId);
  if (recent) {
    recentChats.delete(conversationId); // it's in the store now
    set({
      messages: recent.messages,
      nextCursor: recent.nextCursor,
      loadingHistory: false,
    });
    return mergeNewestPage(
      seq,
      conversationId,
      cachedPage(conversationId) ?? getMessages(token, conversationId),
    );
  }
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
    set({ historyFailed: true });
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
  const { active, openError, historyFailed } = get();
  if (!token) return;
  // this chat is already open: keep it as it is, no reload and no flicker.
  // (Unless it failed to load: then clicking again is a retry.)
  if (
    active?.type === 'direct' &&
    active.user.id === other.id &&
    !openError &&
    !historyFailed
  )
    return;
  // their header right away (with the skeleton under it), not the previous
  // chat's while we ask. Sending meanwhile is fine: by toUserId, the
  // server finds the existing chat
  const seq = startOpening({
    type: 'direct',
    conversation: known ?? null,
    user: other,
  });
  if (known) return loadFirstPage(seq, known.id);

  // 1. does a conversation exist? (only READS; a 404 means "empty chat",
  //    the first message creates it)
  try {
    const { conversation } = await getConversationWith(token, other.id);
    if (seq !== openSeq) return;
    // /with/:userId only finds direct chats
    if (conversation.type !== 'direct') throw new Error('not a direct chat');
    set({ active: { type: 'direct', conversation, user: other } });
    // 2. its newest page of messages
    await loadFirstPage(seq, conversation.id);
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
  const { active, openError, historyFailed } = get();
  if (
    active?.conversation?.id === conversation.id &&
    !openError &&
    !historyFailed
  )
    return;
  const seq = startOpening({ type: 'group', conversation });
  await loadFirstPage(seq, conversation.id);
}

// "Try again" after the open chat's first page failed
export async function retryHistory() {
  const { active } = get();
  const conversationId = active?.conversation?.id;
  if (!active || !conversationId) return;
  const seq = startOpening(active); // the skeleton again, then the page
  await loadFirstPage(seq, conversationId);
}

// the sidebar notice's ✕
export function dismissError() {
  set({ openError: null });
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
  await mergeNewestPage(
    openSeq,
    conversationId,
    getMessages(token, conversationId),
  );
}

// The open chat's newest page, merged into what's shown (catchUp, and a
// chat reopened from recentChats). Fails quietly: what's shown stays
async function mergeNewestPage(
  seq: number,
  conversationId: string,
  newest: Promise<MessagesPage>,
) {
  try {
    const page = await newest;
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
    logger.warn('newest page failed', {
      conversationId,
      ...errorContext(err),
    });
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

// for the socket events (message.updated / .reactions / .deleted): the
// open chat, and the kept ones (a message's id is unique, so applying it
// where it isn't changes nothing)
export function applyEdit(message: ChatMessage) {
  const action: MessagesAction = { type: 'edited', message };
  dispatch(action);
  updateRecent(action, message.conversationId);
}
export function applyReactions(
  messageId: string,
  reactions: MessageReaction[],
) {
  const action: MessagesAction = {
    type: 'reactionsChanged',
    messageId,
    reactions,
  };
  dispatch(action);
  updateRecent(action);
}
export function applyDelete(messageId: string) {
  const action: MessagesAction = { type: 'deleted', messageId };
  dispatch(action);
  updateRecent(action);
}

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

// the chat is gone (you left the group, or deleted the chat): not kept,
// and if it's open, show the empty state
export function close(conversationId: string) {
  recentChats.delete(conversationId);
  if (get().active?.conversation?.id !== conversationId) return;
  openSeq++; // a page still loading for it is thrown away
  set({ active: null, messages: [], nextCursor: null, historyFailed: false });
}

// the phone layout's ← in the chat header: back to the list, whatever is
// open (also a direct chat that has no id yet)
export function closeActive() {
  keepRecent();
  openSeq++;
  set({
    active: null,
    messages: [],
    nextCursor: null,
    openError: null,
    historyFailed: false,
  });
}

// logout: nothing of this login may stay (a response still on its way is
// thrown away too)
export function resetChat() {
  openSeq++;
  pageCache.clear();
  recentChats.clear();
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
