'use client';

import {
  setSettingsView as onOpen,
  useNavigation,
} from '@/lib/stores/navigation';
import { PersonInfo } from '../common/PersonInfo';
import { StarIcon } from '../icons/StarIcon';
import { LockIcon } from '../icons/LockIcon';
import { KeyIcon } from '../icons/KeyIcon';
import { BellIcon } from '../icons/BellIcon';
import type { SettingsPanelProps } from './types';

// The Settings tab in the sidebar: your profile, Favorites, Privacy,
// Notifications and Account rows. Each opens its panel on the right.
export function SettingsPanel({ user, favoritesCount }: SettingsPanelProps) {
  const open = useNavigation((s) => s.settingsView);
  return (
    <div className="flex-1 overflow-y-auto p-3">
      <button
        type="button"
        onClick={() => onOpen('profile')}
        className={`flex w-full rounded-lg px-3 py-3 text-left hover:bg-zinc-50 ${open === 'profile' ? 'bg-zinc-100' : ''}`}
      >
        <PersonInfo user={user} />
      </button>

      <button
        type="button"
        onClick={() => onOpen('favorites')}
        className={`mt-2 flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm text-zinc-900 hover:bg-zinc-50 ${open === 'favorites' ? 'bg-zinc-100' : ''}`}
      >
        <span className="flex items-center gap-3">
          <span className="text-amber-500">
            <StarIcon filled />
          </span>
          Favorites
        </span>
        <span className="text-xs text-zinc-500">{favoritesCount}</span>
      </button>

      <button
        type="button"
        onClick={() => onOpen('privacy')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-zinc-900 hover:bg-zinc-50 ${open === 'privacy' ? 'bg-zinc-100' : ''}`}
      >
        <span className="text-zinc-500">
          <LockIcon />
        </span>
        Privacy
      </button>

      <button
        type="button"
        onClick={() => onOpen('notifications')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-zinc-900 hover:bg-zinc-50 ${open === 'notifications' ? 'bg-zinc-100' : ''}`}
      >
        <span className="text-zinc-500">
          <BellIcon />
        </span>
        Notifications
      </button>

      <button
        type="button"
        onClick={() => onOpen('account')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-zinc-900 hover:bg-zinc-50 ${open === 'account' ? 'bg-zinc-100' : ''}`}
      >
        <span className="text-zinc-500">
          <KeyIcon />
        </span>
        Account
      </button>
    </div>
  );
}
