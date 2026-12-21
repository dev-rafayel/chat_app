import { create } from 'zustand';
import type { ChatMessage } from '@chat/shared';
import {
  getUsersByIds,
  listConversations,
  setConversationMuted,
  setConversationPinned,
  updateGroupSettings,
} from '@/lib/api';
import { errorContext, logger } from '@/lib/logger';
import { getAccessToken } from '@/lib/session';
import type {
  Conversation,
  ConversationItem,
  GroupConversation,
  SearchUser,
} from '@/lib/types';
import { USERS_PER_REQUEST } from './constants';

// The chat list on the left, and everyone it mentions. The store holds the
// data; the functions below load it and apply live events to it
const initial = {
  items: null as ConversationItem[] | null, // null = not loaded yet
  // everyone the list mentions, by id (see peopleIds)
  people: new Map() as ReadonlyMap<string, SearchUser>,
  error: null as string | null,
};

export const useConversationsStore = create(() => initial);
const { setState: set, getState: get } = useConversationsStore;

// +1 per load: an older load that answers late is thrown away
let loadSeq = 0;
// ids loadPeople already asked for (each only once)
const asked = new Set<string>();

// Everyone in the list: the other person of each direct chat, every
// group's members (for "Ann: hi", author names and "Ann is typing…"), and
// whoever a last message names
function peopleIds(conversations: Conversation[]): string[] {
  const ids = new Set<string>();
  for (const c of conversations) {
    if (c.type === 'direct') ids.add(c.otherUserId);
    else c.memberIds.forEach((id) => ids.add(id));
    // the preview's people: "Ann left", "Ann removed Bob" name people who
    // aren't members anymore (else the list says "Someone")
    if (c.lastMessage) {
      ids.add(c.lastMessage.authorId);
      c.lastMessage.userIds?.forEach((id) => ids.add(id));
    }
  }
  return [...ids];
}

// (Re)load the list: previews, unread counts, and chats that appeared or
// went away (also after a reconnect: events were missed meanwhile)
export async function refreshConversations() {
  const token = getAccessToken();
  if (!token) return;
  const seq = ++loadSeq;
  // Try again after a failed first load: the skeleton again meanwhile
  if (get().error) set({ error: null });
  try {
    const { conversations } = await listConversations(token);
    if (seq !== loadSeq) return;
    // in parts of 100 (the endpoint's limit), all at once
    const ids = peopleIds(conversations);
    const parts: string[][] = [];
    for (let i = 0; i < ids.length; i += USERS_PER_REQUEST)
      parts.push(ids.slice(i, i + USERS_PER_REQUEST));
    const pages = await Promise.all(
      parts.map((part) => getUsersByIds(token, part)),
    );
    if (seq !== loadSeq) return;

    const byId = new Map(
      pages.flatMap(({ users }) => users.map((u) => [u.id, u] as const)),
    );
    set((s) => ({
      error: null,
      // merged, not replaced: keeps people loaded by loadPeople (former
      // members named in an open chat)
      people: new Map([...s.people, ...byId]),
      items: conversations.map((c) => ({
        conversation: c,
        user: c.type === 'direct' ? (byId.get(c.otherUserId) ?? null) : null,
      })),
    }));
  } catch (err) {
    logger.warn('chat list load failed', errorContext(err));
    if (seq === loadSeq) set({ error: `Couldn't load chats` });
  }
}

// one chat in the list changed: `change` gets it and returns the new one
function updateChat(id: string, change: (c: Conversation) => Conversation) {
  set((s) => ({
    items:
      s.items?.map((i) =>
        i.conversation.id === id
          ? { ...i, conversation: change(i.conversation) }
          : i,
      ) ?? null,
  }));
}
// the same, for a group only (a direct chat with that id stays as it is)
function updateGroup(
  id: string,
  change: (g: GroupConversation) => GroupConversation,
) {
  updateChat(id, (c) => (c.type === 'group' ? change(c) : c));
}

// a group has one more admin (the others stay admins)
export const onAdminChanged = (conversationId: string, userId: string) =>
  updateGroup(conversationId, (g) =>
    g.removed || g.adminIds.includes(userId)
      ? g
      : { ...g, adminIds: [...g.adminIds, userId] },
  );

// someone in a group is no longer an admin (still a member)
export const onAdminDismissed = (conversationId: string, userId: string) =>
  updateGroup(conversationId, (g) => ({
    ...g,
    adminIds: g.adminIds.filter((id) => id !== userId),
  }));

// a group got a new title (by its admin, maybe in another tab)
export const onRenamed = (conversationId: string, title: string) =>
  updateGroup(conversationId, (g) => ({ ...g, title }));

// a group's new photo (conversation.photo_changed, or your own upload);
// null = removed
export const onPhotoChanged = (
  conversationId: string,
  avatarUrl: string | null,
) => updateGroup(conversationId, (g) => ({ ...g, avatarUrl }));

// a group's admin switches (Group info)
type GroupSwitch = 'onlyAdminsSend' | 'onlyAdminsAdd';
// the switches being saved right now, as "<groupId>:<switch>"
const savingSwitches = new Set<string>();
const switchKey = (groupId: string, key: GroupSwitch) => `${groupId}:${key}`;

// an admin changed the group's switches (live). A switch you're saving
// right now keeps what you clicked: an event from an earlier save (or the
// other switch's) must not flip it back for a moment
export function onGroupSettingsChanged(
  conversationId: string,
  onlyAdminsSend: boolean,
  onlyAdminsAdd: boolean,
) {
  const saving = (key: GroupSwitch) =>
    savingSwitches.has(switchKey(conversationId, key));
  updateGroup(conversationId, (g) => ({
    ...g,
    onlyAdminsSend: saving('onlyAdminsSend')
      ? g.onlyAdminsSend
      : onlyAdminsSend,
    onlyAdminsAdd: saving('onlyAdminsAdd') ? g.onlyAdminsAdd : onlyAdminsAdd,
  }));
}

// a switch in Group info: moves at once, moves back if the server says no.
// Throws then (after moving it back), so the dialog can say why. A second
// click on the same switch while it's saving is ignored
export async function changeGroupSetting(
  conversationId: string,
  key: GroupSwitch,
  value: boolean,
) {
  const token = getAccessToken();
  const saving = switchKey(conversationId, key);
  if (!token || savingSwitches.has(saving)) return;
  savingSwitches.add(saving);
  updateGroup(conversationId, (g) => ({ ...g, [key]: value }));
  try {
    await updateGroupSettings(token, conversationId, { [key]: value });
    logger.info('group setting changed', { conversationId, key, value });
  } catch (err) {
    updateGroup(conversationId, (g) => ({ ...g, [key]: !value }));
    logger.warn('group setting failed', {
      conversationId,
      key,
      ...errorContext(err),
    });
    throw err;
  } finally {
    savingSwitches.delete(saving);
  }
}

// a chat was pinned or unpinned (here, or live from another tab): it
// moves to its new place
export function onPinned(conversationId: string, pinnedAt: string | null) {
  updateChat(conversationId, (c) => ({ ...c, pinnedAt }));
  const { items } = get();
  if (items) set({ items: ordered(items) });
}

// Pin / Unpin in the chat's menu: moves at once, back if the server says
// no. The server's live event then sets its real pinned time
export async function setPinned(conversationId: string, pinned: boolean) {
  const token = getAccessToken();
  if (!token) return;
  const before =
    get().items?.find((i) => i.conversation.id === conversationId)?.conversation
      .pinnedAt ?? null;
  onPinned(conversationId, pinned ? new Date().toISOString() : null);
  try {
    await setConversationPinned(token, conversationId, pinned);
    logger.info('conversation pin set', { conversationId, pinned });
  } catch (err) {
    onPinned(conversationId, before);
    logger.warn('conversation pin failed', {
      conversationId,
      ...errorContext(err),
    });
  }
}

// a chat was muted or unmuted (here, or live from another tab)
export const onMuted = (conversationId: string, muted: boolean) =>
  updateChat(conversationId, (c) => ({ ...c, muted }));

// the mute button: shows the change at once, puts it back if the server
// says no
export async function setMuted(conversationId: string, muted: boolean) {
  const token = getAccessToken();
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

// Names of people the list doesn't mention, e.g. someone who left a group
// but still wrote messages in it (or appears in "Ann removed Bob"). Each
// id is asked for once; unknown ones stay "Someone"
export async function loadPeople(ids: string[]) {
  const token = getAccessToken();
  const { people } = get();
  const missing = ids.filter((id) => !people.has(id) && !asked.has(id));
  if (!token || missing.length === 0) return;
  missing.forEach((id) => asked.add(id));
  try {
    const { users } = await getUsersByIds(
      token,
      missing.slice(0, USERS_PER_REQUEST),
    );
    set((s) => ({
      people: new Map([...s.people, ...users.map((u) => [u.id, u] as const)]),
    }));
  } catch (err) {
    missing.forEach((id) => asked.delete(id)); // try again later
    logger.warn('loading names failed', errorContext(err));
  }
}

// The list's order, the same as the server's: pinned chats first (the
// newest pin on top), then the rest by their newest message (a new group
// without messages: by when it was made). ISO times sort as text.
function ordered(items: ConversationItem[]): ConversationItem[] {
  const time = ({ conversation: c }: ConversationItem) =>
    c.lastMessageAt ?? c.createdAt;
  return items.toSorted((a, b) => {
    const pa = a.conversation.pinnedAt;
    const pb = b.conversation.pinnedAt;
    if (pa || pb) {
      if (!pa) return 1;
      if (!pb) return -1;
      return pb.localeCompare(pa);
    }
    return time(b).localeCompare(time(a));
  });
}

// a new message in some chat: new time and preview, moved to the top (of
// the unpinned chats, or of the pinned ones if it's pinned)
export function onMessage(message: ChatMessage, countAsUnread: boolean) {
  const { items } = get();
  if (!items) return; // first load still running: it will include this chat
  const item = items.find((i) => i.conversation.id === message.conversationId);
  if (!item) return void refreshConversations(); // a new chat: fetch the list

  const { conversation } = item;
  const updated = {
    ...item,
    conversation: {
      ...conversation,
      lastMessageAt: message.createdAt,
      lastMessage: {
        id: message.id,
        body: message.body,
        authorId: message.authorId,
        kind: message.kind,
        userIds: message.userIds,
      },
      unreadCount: countAsUnread
        ? Math.min(conversation.unreadCount + 1, 10)
        : conversation.unreadCount,
    },
  };
  set({ items: ordered([updated, ...items.filter((i) => i !== item)]) });
}

// a message was edited: if it's its chat's last message, update the
// preview text. Stays in place: an edit doesn't make the chat newer.
export const onMessageUpdated = (message: ChatMessage) =>
  updateChat(message.conversationId, (c) =>
    c.lastMessage?.id === message.id
      ? { ...c, lastMessage: { ...c.lastMessage, body: message.body } }
      : c,
  );

// the last message was deleted: the server knows the new preview
export function onMessageDeleted(conversationId: string, messageId: string) {
  if (lastMessageOf(conversationId)?.id === messageId)
    void refreshConversations();
}

// the server saved my read pointer for this chat: badge back to 0. Read
// only up to an older message (newer ones came meanwhile): ask the list
export function onRead(conversationId: string, upToId?: string) {
  const last = lastMessageOf(conversationId);
  if (upToId && last && upToId < last.id) return void refreshConversations();
  updateChat(conversationId, (c) =>
    c.unreadCount === 0 ? c : { ...c, unreadCount: 0 },
  );
}

function lastMessageOf(conversationId: string) {
  return get().items?.find((i) => i.conversation.id === conversationId)
    ?.conversation.lastMessage;
}

// someone left a group, or its admin removed them (removed).
// - you left: it's gone from your list
// - you were removed: it stays, read-only: fetch the list (it says
//   `removed` now)
// - someone else: fetch the list (its members changed, and if the admin
//   left, so did the admin)
export function onMemberLeft(
  conversationId: string,
  userId: string,
  myId: string,
  removed: boolean,
) {
  if (userId !== myId || removed) return void refreshConversations();
  set((s) => ({
    items: s.items?.filter((i) => i.conversation.id !== conversationId) ?? null,
  }));
}

// you deleted a direct chat (here or in another tab): it leaves the list.
// A new message brings it back (onMessage fetches the list)
export function onCleared(conversationId: string) {
  set((s) => ({
    items: s.items?.filter((i) => i.conversation.id !== conversationId) ?? null,
  }));
}

// logout: nothing of this login may stay
export function resetConversations() {
  loadSeq++;
  asked.clear();
  savingSwitches.clear();
  set(initial);
}
