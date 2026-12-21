import { create } from 'zustand';
import type { AppNotification } from '@chat/shared';
import {
  getNotifications,
  getUnreadCount,
  markNotificationsRead,
} from '@/lib/api';
import { errorContext, logger } from '@/lib/logger';
import { getAccessToken } from '@/lib/session';

// The bell: the Activity list (null = not loaded yet: it's fetched the
// first time Activity opens) and the unread count
const initial = {
  items: null as AppNotification[] | null,
  unreadCount: 0,
  nextCursor: null as string | null,
  // the ones that were unread when Activity was opened. Opening marks them
  // read on the server at once, but they stay highlighted for this visit,
  // so you can see what's new (Slack does the same)
  freshIds: new Set() as ReadonlySet<string>,
  // the first page couldn't be loaded: LoadError with Try again (which
  // calls openActivity again) instead of the skeleton
  loadFailed: false,
};
export const useNotificationsStore = create(() => initial);
const { setState: set, getState: get } = useNotificationsStore;

// true while openActivity is running: a double click doesn't load twice
let opening = false;

// the unread count, once per login
export async function loadUnreadCount(token: string) {
  try {
    const { count } = await getUnreadCount(token);
    set({ unreadCount: count });
  } catch (err) {
    logger.warn('unread count failed', errorContext(err));
  }
}

// change the loaded list (nothing to do while it isn't loaded)
function updateItems(change: (items: AppNotification[]) => AppNotification[]) {
  set((s) => (s.items ? { items: change(s.items) } : s));
}

// everything up to `upTo` is read (here, or in another tab)
const markReadUpTo = (upTo: string) =>
  updateItems((items) =>
    items.map((n) =>
      n.readAt === null && n.createdAt <= upTo ? { ...n, readAt: upTo } : n,
    ),
  );

export function onNew(notification: AppNotification) {
  // already have it (the same event came twice): change nothing
  if (get().items?.some((n) => n.id === notification.id)) return;
  updateItems((items) => [notification, ...items]);
  set((s) => ({ unreadCount: s.unreadCount + 1 }));
}

export function onRemoved(notificationId: string, wasUnread: boolean) {
  updateItems((items) => items.filter((n) => n.id !== notificationId));
  if (wasUnread) set((s) => ({ unreadCount: Math.max(0, s.unreadCount - 1) }));
}

export function onReadElsewhere(upTo: string, count: number) {
  markReadUpTo(upTo);
  set({ unreadCount: count });
}

// you read a chat (in any tab): that chat's notifications up to the
// message you saw are read. ULIDs sort by time, so a text <= works.
export function onChatRead(
  conversationId: string,
  upToMessageId: string,
  count: number,
) {
  const now = new Date().toISOString();
  updateItems((items) =>
    items.map((n) =>
      n.readAt === null &&
      n.conversationId === conversationId &&
      n.messageId <= upToMessageId
        ? { ...n, readAt: now }
        : n,
    ),
  );
  set({ unreadCount: count });
}

// Activity was opened: load the first page (only the first time), then
// mark what's shown as read. Up to the NEWEST SHOWN one, not "all": one
// that arrives meanwhile was never seen, so it stays unread.
export async function openActivity() {
  const token = getAccessToken();
  if (!token || opening) return; // a 2nd click while loading
  opening = true;
  try {
    if (get().items === null) {
      set({ loadFailed: false }); // Try again: the skeleton meanwhile
      const page = await getNotifications(token);
      set({ items: page.notifications, nextCursor: page.nextCursor });
    }
    const shown = get().items ?? [];
    const unread = shown.filter((n) => n.readAt === null);
    set({ freshIds: new Set(unread.map((n) => n.id)) });
    if (unread.length === 0) return; // nothing new: don't bother the server

    const upTo = shown[0].createdAt; // newest first
    await markNotificationsRead(token, upTo);
    markReadUpTo(upTo); // the same as the other tabs do on notification.read
    set({ unreadCount: 0 });
  } catch (err) {
    logger.warn('notifications open failed', errorContext(err));
    if (get().items === null) set({ loadFailed: true });
  } finally {
    opening = false;
  }
}

// After a reconnect: notifications sent while the socket was down were
// never pushed here. Fetch the unread count again, and the first page if
// Activity was already loaded (it replaces what's shown: older pages come
// back with "Load more"). Not loaded yet: opening Activity fetches it.
export async function refreshNotifications() {
  const token = getAccessToken();
  if (!token) return;
  try {
    const [{ count }, page] = await Promise.all([
      getUnreadCount(token),
      get().items !== null ? getNotifications(token) : null,
    ]);
    set({ unreadCount: count });
    if (page) set({ items: page.notifications, nextCursor: page.nextCursor });
  } catch (err) {
    // the bell stays as it was; the next reconnect (or a reload) retries
    logger.warn('notifications refresh failed', errorContext(err));
  }
}

export async function loadMoreNotifications() {
  const token = getAccessToken();
  const { nextCursor } = get();
  if (!token || !nextCursor) return;
  try {
    const page = await getNotifications(token, nextCursor);
    set((s) => ({
      items: [...(s.items ?? []), ...page.notifications],
      nextCursor: page.nextCursor,
    }));
  } catch (err) {
    logger.warn('failed loading more notifications', errorContext(err));
  }
}

export function resetNotifications() {
  opening = false;
  set(initial);
}
