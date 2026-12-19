import type { AppNotification } from '@chat/shared';
import { useEffect, useRef, useState } from 'react';
import {
  getNotifications,
  getUnreadCount,
  markNotificationsRead,
} from '../../api';
import { errorContext, logger } from '../../logger';

export function useNotifications(token: string | null) {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  // true while open() is running: a double click doesn't load twice
  const openingRef = useRef(false);
  // the ones that were unread when Activity was opened. Opening marks them
  // read on the server at once, but they stay highlighted for this visit,
  // so you can see what's new (Slack does the same)
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getUnreadCount(token)
      .then(({ count }) => {
        if (!cancelled) setUnreadCount(count);
      })
      .catch((err) => logger.warn('unread count failed', errorContext(err)));

    return () => {
      cancelled = true;
    };
  }, [token]);

  function onNew(notification: AppNotification) {
    // already have it (the same event came twice): change nothing
    if (items?.some((n) => n.id === notification.id)) return;

    setItems((prev) => {
      if (!prev) return prev; // not loaded: it's fetched when the bell opens

      if (prev.some((n) => n.id === notification.id)) return prev;
      return [notification, ...prev];
    });

    setUnreadCount((c) => c + 1);
  }

  function onRemoved(notificationId: string, wasUnread: boolean) {
    setItems((prev) => {
      if (!prev) return prev;
      return prev.filter((n) => n.id !== notificationId);
    });

    if (wasUnread) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  }

  function onReadElsewhere(upTo: string, count: number) {
    setItems((prev) => {
      if (!prev) return prev;
      return prev.map((n) =>
        n.readAt === null && n.createdAt <= upTo ? { ...n, readAt: upTo } : n,
      );
    });

    setUnreadCount(count);
  }

  // you read a chat (in any tab): that chat's notifications up to the
  // message you saw are read. ULIDs sort by time, so a text <= works.
  function onChatRead(
    conversationId: string,
    upToMessageId: string,
    count: number,
  ) {
    setItems((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      return prev.map((n) =>
        n.readAt === null &&
        n.conversationId === conversationId &&
        n.messageId <= upToMessageId
          ? { ...n, readAt: now }
          : n,
      );
    });

    setUnreadCount(count);
  }

  // The bell was clicked: load the first page (only the first time), then
  // mark what's shown as read. Up to the NEWEST SHOWN one, not "all": one
  // that arrives meanwhile was never seen, so it stays unread.
  async function open() {
    if (!token || openingRef.current) return; // a 2nd click while loading
    openingRef.current = true;

    try {
      // `items` doesn't change until the next render, so the freshly loaded
      // page is kept in this variable for the steps below
      let shown = items;
      if (shown === null) {
        const page = await getNotifications(token);
        shown = page.notifications;
        setItems(shown);
        setNextCursor(page.nextCursor);
      }

      const unread = shown.filter((n) => n.readAt === null);
      setFreshIds(new Set(unread.map((n) => n.id)));

      // nothing new to mark: don't bother the server
      if (unread.length === 0) return;

      const upTo = shown[0].createdAt; // newest first
      await markNotificationsRead(token, upTo);

      // the same as the other tabs do on `notification.read`
      setItems(
        (prev) =>
          prev?.map((n) =>
            n.readAt === null && n.createdAt <= upTo
              ? { ...n, readAt: upTo }
              : n,
          ) ?? prev,
      );
      setUnreadCount(0);
    } catch (err) {
      logger.warn('notifications open failed', errorContext(err));
    } finally {
      openingRef.current = false;
    }
  }

  // After a reconnect: notifications sent while the socket was down were
  // never pushed here. Fetch the unread count again, and the first page if
  // Activity was already loaded (it replaces what's shown: older pages come
  // back with "Load more"). Not loaded yet: opening the bell fetches it.
  async function refresh() {
    if (!token) return;
    try {
      const [{ count }, page] = await Promise.all([
        getUnreadCount(token),
        items !== null ? getNotifications(token) : null,
      ]);
      setUnreadCount(count);
      if (page) {
        setItems(page.notifications);
        setNextCursor(page.nextCursor);
      }
    } catch (err) {
      // the bell stays as it was; the next reconnect (or a reload) retries
      logger.warn('notifications refresh failed', errorContext(err));
    }
  }

  async function loadMore() {
    if (!token || !nextCursor) return;
    try {
      const page = await getNotifications(token, nextCursor);
      setItems((prev) => [...(prev ?? []), ...page.notifications]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      logger.warn('failed loading more notifications', errorContext(err));
    }
  }

  return {
    items,
    unreadCount,
    nextCursor,
    freshIds,
    open,
    loadMore,
    refresh,
    onNew,
    onRemoved,
    onReadElsewhere,
    onChatRead,
  };
}
