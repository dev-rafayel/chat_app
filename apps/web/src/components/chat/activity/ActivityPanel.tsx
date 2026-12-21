'use client';

import { useState } from 'react';
import { ActivityListSkeleton } from './ActivityListSkeleton';
import { notificationAction } from '@/lib/notifications/notificationText';
import { nameOrSomeone } from '@/lib/users';
import { Avatar } from '../common/Avatar';
import { BellIcon } from '../icons/BellIcon';
import { useShallow } from 'zustand/react/shallow';
import { useConversationsStore } from '@/lib/stores/conversations';
import { openNotification } from '@/lib/stores/navigation';
import {
  loadMoreNotifications,
  openActivity,
  useNotificationsStore,
} from '@/lib/stores/notifications';
import { LoadError } from '@/components/ui/LoadError';
import { ACTIVITY_LOAD_ERROR_TITLE } from './constants';

// "now", "5m", "3h", "Mon", "Dec 2": short, like Slack's Activity
function timeAgo(iso: string): string {
  const date = new Date(iso);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  if (hours < 24 * 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// The Activity tab: everything that happened to you, newest first.
// Unread rows are highlighted with a dot; a click opens that chat.
export function ActivityPanel() {
  const { items, freshIds, nextCursor, loadFailed } = useNotificationsStore(
    useShallow((s) => s),
  );
  // who did it, if the chat list knows them; null = unknown
  const people = useConversationsStore((s) => s.people);
  const [loadingMore, setLoadingMore] = useState(false);

  async function loadMore() {
    setLoadingMore(true);
    await loadMoreNotifications(); // logs its own errors, never throws
    setLoadingMore(false);
  }

  return (
    <div className="flex flex-col">
      <h2 className="px-1 pb-2 text-sm font-semibold">Activity</h2>

      {items === null && loadFailed ? (
        <LoadError
          title={ACTIVITY_LOAD_ERROR_TITLE}
          onRetry={openActivity}
          compact
        />
      ) : items === null ? (
        <ActivityListSkeleton />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <span className="rounded-full bg-fill p-3 text-faint">
            <BellIcon className="h-6 w-6" />
          </span>
          <p className="text-sm font-medium text-secondary">
            You&apos;re all caught up
          </p>
          <p className="text-xs text-muted">
            New messages and reactions to you will show up here.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {items.map((n) => {
            const actor = people.get(n.actorId) ?? null;
            const name = nameOrSomeone(actor);
            // unread now, or unread when you opened Activity this time
            const unread = n.readAt === null || freshIds.has(n.id);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => openNotification(n)}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-fill ${
                    unread ? 'bg-accent-soft/70' : ''
                  }`}
                >
                  <Avatar
                    id={n.actorId}
                    name={name}
                    size="sm"
                    src={actor?.avatarUrl}
                  />

                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm">
                        <span
                          className={
                            unread
                              ? 'font-semibold text-fg'
                              : 'font-medium text-secondary'
                          }
                        >
                          {name}
                        </span>
                        <span className="text-muted">
                          {' '}
                          {notificationAction(n)}
                        </span>
                      </span>
                      <time
                        dateTime={n.createdAt}
                        className={`shrink-0 text-xs ${
                          unread ? 'font-semibold text-accent' : 'text-faint'
                        }`}
                      >
                        {timeAgo(n.createdAt)}
                      </time>
                    </span>
                    <span
                      className={`truncate text-sm ${
                        unread ? 'font-semibold text-fg' : 'text-muted'
                      }`}
                    >
                      {n.preview}
                    </span>
                  </span>

                  {unread && (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* the next page on its way: a few fake rows where it will appear */}
      {loadingMore && <ActivityListSkeleton rows={3} />}

      {items !== null && nextCursor !== null && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          className="mt-2 cursor-pointer rounded-md py-2 text-sm font-medium text-accent hover:bg-accent-soft disabled:cursor-default disabled:opacity-50"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
