'use client';

import { useState } from 'react';
import type { NotificationSettings } from '@chat/shared';
import {
  setDeviceSetting,
  useDeviceSettings,
} from '@/lib/notifications/deviceSettings';
import { playNotificationSound } from '@/lib/notifications/notificationSound';
import { BellIcon } from '../icons/BellIcon';
import { PanelHeader } from './PanelHeader';
import { Toggle } from './Toggle';
import type { NotificationsPanelProps, SettingRowProps } from './types';
import type { DeviceSettings } from '@/lib/types';

// Settings → Notifications, on the right side. Two kinds of switches:
// - account (saved on the server, every device): show notifications,
//   reactions, mentions. The notification service follows them
// - this device (the browser): sound, and the text in pop-ups
// Muted chats opens the list of chats you muted, to unmute them.
export function NotificationsPanel({
  settings,
  error,
  onChange,
  mutedChats,
  onUnmute,
  onClose,
}: NotificationsPanelProps) {
  const device = useDeviceSettings();
  const [showMuted, setShowMuted] = useState(false);

  // an account switch (disabled until the settings have loaded)
  function account(
    key: keyof NotificationSettings,
    label: string,
    hint?: string,
  ) {
    return (
      <SettingRow
        label={label}
        hint={hint}
        checked={settings?.[key] ?? true}
        disabled={!settings}
        onChange={(value) => onChange(key, value)}
      />
    );
  }

  // a switch of this device. Turning a sound on plays it once: you hear
  // what it is (and the click lets the browser play sounds from now on)
  function onDevice(key: keyof DeviceSettings, label: string, hint: string) {
    return (
      <SettingRow
        label={label}
        hint={hint}
        checked={device[key]}
        onChange={(value) => {
          setDeviceSetting(key, value);
          if (value && key !== 'showPreview') playNotificationSound();
        }}
      />
    );
  }

  if (showMuted) {
    return (
      <div className="flex flex-1 flex-col">
        <PanelHeader title="Muted chats" onClose={() => setShowMuted(false)} />
        <div className="flex-1 overflow-y-auto p-4">
          {mutedChats.length === 0 ? (
            <p className="mx-auto max-w-md text-sm text-zinc-500">
              No muted chats. Mute one with the bell at the top of the chat.
            </p>
          ) : (
            <ul className="mx-auto max-w-md divide-y divide-zinc-100 rounded-lg border border-zinc-200">
              {mutedChats.map((chat) => (
                <li
                  key={chat.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <span className="truncate text-sm text-zinc-900">
                    {chat.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUnmute(chat.id)}
                    className="shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
                  >
                    Unmute
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Notifications" onClose={onClose} />

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex max-w-md flex-col gap-6">
          <button
            type="button"
            onClick={() => setShowMuted(true)}
            className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 px-4 py-3 text-left hover:bg-zinc-50"
          >
            <span className="flex items-center gap-3">
              <span className="text-zinc-500">
                <BellIcon off />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-medium text-zinc-900">
                  Muted chats
                </span>
                <span className="text-xs text-zinc-500">
                  No notifications from them, except @mentions
                </span>
              </span>
            </span>
            <span className="text-xs text-zinc-500">{mutedChats.length} ›</span>
          </button>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Section title="Direct messages">
            {account('directMessages', 'Show notifications')}
            {onDevice('directSound', 'Sound', 'On this device')}
            {account('directReactions', 'Reaction notifications')}
          </Section>

          <Section title="Groups">
            {account('groupMessages', 'Show notifications')}
            {onDevice('groupSound', 'Sound', 'On this device')}
            {account('groupReactions', 'Reaction notifications')}
            {account(
              'groupMentions',
              'Mention notifications',
              'When someone @mentions you, even with group notifications off or the group muted',
            )}
          </Section>

          <Section title="Pop-ups">
            {onDevice(
              'showPreview',
              'Show preview',
              'The message text in pop-ups, on this device',
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

// a titled box of rows
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 px-1 text-xs font-medium text-zinc-500">{title}</h3>
      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
        {children}
      </div>
    </section>
  );
}

// one switch with its label (and a line under it)
function SettingRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: SettingRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <span className="flex flex-col">
        <span className="text-sm text-zinc-900">{label}</span>
        {hint && <span className="text-xs text-zinc-500">{hint}</span>}
      </span>
      <Toggle
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        label={label}
      />
    </div>
  );
}
