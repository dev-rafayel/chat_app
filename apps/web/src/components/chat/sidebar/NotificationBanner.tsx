'use client';

import {
  askNotificationPermission,
  notificationSupported,
} from '@/lib/notifications/systemNotification';
import { useState, useSyncExternalStore } from 'react';
import { BellIcon } from '../icons/BellIcon';
import { CloseIcon } from '../icons/LineIcons';

// ✕ on the banner: not asked again in this browser
const DISMISSED_KEY = 'notificationBannerDismissed';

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
  const [closed, setClosed] = useState(false);
  const isClient = useIsClient();

  // the click's answer if there is one, otherwise what the browser says now
  const permission =
    answer ??
    (isClient && notificationSupported() ? Notification.permission : null);

  if (permission !== 'default') return null;
  if (closed || (isClient && localStorage.getItem(DISMISSED_KEY) === '1'))
    return null;

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, '1');
    setClosed(true);
  }

  async function handlePermission() {
    const res = await askNotificationPermission();
    setAnswer(res);
  }

  return (
    // one slim line: bell, text, "Turn on", ✕
    <div className="mb-3 flex items-center gap-2 rounded-xl bg-accent-soft py-1.5 pr-1.5 pl-3">
      <BellIcon className="size-4 text-accent" />
      <p className="min-w-0 flex-1 truncate text-[13px] text-secondary">
        Turn on notifications
      </p>
      <button
        type="button"
        onClick={handlePermission}
        className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-[13px] font-semibold text-accent hover:bg-accent/10"
      >
        Turn on
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        title="Not now"
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-fg/10 hover:text-fg"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </div>
  );
}
