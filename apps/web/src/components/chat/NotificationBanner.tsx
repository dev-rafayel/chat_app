'use client';

import {
  askNotificationPermission,
  notificationSupported,
} from '@/lib/systemNotification';
import { useState, useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}

export function NotificationBanner() {
  const [answer, setAnswer] = useState<NotificationPermission | null>(null);
  const isClient = useIsClient();

  // the click's answer if there is one, otherwise what the browser says now
  const permission =
    answer ??
    (isClient && notificationSupported() ? Notification.permission : null);

  if (permission !== 'default') return null;

  async function handlePermission() {
    const res = await askNotificationPermission();
    setAnswer(res);
  }

  return (
    <div className="mb-3 flex items-center gap-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2.5">
      <BellIcon />
      <p className="min-w-0 flex-1 text-sm text-zinc-700">
        Get notified about new messages
      </p>
      <button
        type="button"
        onClick={handlePermission}
        className="shrink-0 cursor-pointer rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
      >
        Turn on
      </button>
    </div>
  );
}

function BellIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 shrink-0 text-indigo-600"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
