'use client';

import { nameOf } from '@/lib/users';
import { Avatar } from './Avatar';
import type { SettingsPanelProps } from './types';

// The Settings tab in the sidebar: one row with your avatar and name.
// Clicking it opens your profile on the right (ProfilePanel).
export function SettingsPanel({
  user,
  profileOpen,
  onOpenProfile,
}: SettingsPanelProps) {
  const name = nameOf(user);

  return (
    <div className="flex-1 overflow-y-auto p-3">
      <button
        type="button"
        onClick={onOpenProfile}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-zinc-50 ${profileOpen ? 'bg-zinc-100' : ''}`}
      >
        <Avatar name={name} size="md" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-zinc-900">
            {name}
          </span>
          <span className="truncate text-xs text-zinc-500">
            @{user.username}
          </span>
        </span>
      </button>
    </div>
  );
}
