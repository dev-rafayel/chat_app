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
        className={`flex w-full rounded-lg px-3 py-3 text-left hover:bg-subtle ${open === 'profile' ? 'bg-fill' : ''}`}
      >
        <PersonInfo user={user} />
      </button>

      <button
        type="button"
        onClick={() => onOpen('favorites')}
        className={`mt-2 flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm text-fg hover:bg-subtle ${open === 'favorites' ? 'bg-fill' : ''}`}
      >
        <span className="flex items-center gap-3">
          <span className="text-amber-500">
            <StarIcon filled />
          </span>
          Favorites
        </span>
        <span className="text-xs text-muted">{favoritesCount}</span>
      </button>

      <button
        type="button"
        onClick={() => onOpen('privacy')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-fg hover:bg-subtle ${open === 'privacy' ? 'bg-fill' : ''}`}
      >
        <span className="text-muted">
          <LockIcon />
        </span>
        Privacy
      </button>

      <button
        type="button"
        onClick={() => onOpen('notifications')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-fg hover:bg-subtle ${open === 'notifications' ? 'bg-fill' : ''}`}
      >
        <span className="text-muted">
          <BellIcon />
        </span>
        Notifications
      </button>

      <button
        type="button"
        onClick={() => onOpen('account')}
        className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-fg hover:bg-subtle ${open === 'account' ? 'bg-fill' : ''}`}
      >
        <span className="text-muted">
          <KeyIcon />
        </span>
        Account
      </button>
    </div>
  );
}
