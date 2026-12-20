'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/apiError';
import { changeGroupSetting } from '@/lib/stores/conversations';
import type { GroupSettingsProps } from './types';
import {
  GROUP_SETTING_FAILED_TEXT,
  ONLY_ADMINS_ADD_LABEL,
  ONLY_ADMINS_SEND_LABEL,
} from './constants';
import { Toggle } from '../settings/Toggle';

type Switch = 'onlyAdminsSend' | 'onlyAdminsAdd';

const SWITCHES: { key: Switch; label: string }[] = [
  { key: 'onlyAdminsSend', label: ONLY_ADMINS_SEND_LABEL },
  { key: 'onlyAdminsAdd', label: ONLY_ADMINS_ADD_LABEL },
];

// The group info dialog, for admins: the group's two switches. A switch
// moves as soon as it's clicked and moves back if saving fails (with the
// reason under them). Only the one being saved waits; the other switch and
// the rest of the dialog stay usable. The members see the change live
export function GroupSettings({ conversation }: GroupSettingsProps) {
  const [saving, setSaving] = useState<ReadonlySet<Switch>>(new Set());
  const [error, setError] = useState<string | null>(null);

  async function change(key: Switch, value: boolean) {
    setError(null);
    setSaving((s) => new Set(s).add(key));
    try {
      await changeGroupSetting(conversation.id, key, value);
    } catch (err) {
      // refused (e.g. you're no longer an admin): the server's reason;
      // network / 5xx: the generic text
      setError(
        err instanceof ApiError && err.status < 500
          ? err.message
          : GROUP_SETTING_FAILED_TEXT,
      );
    } finally {
      setSaving((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <div className="flex flex-col gap-1 border-b border-zinc-200 px-4 pb-3">
      {SWITCHES.map(({ key, label }) => (
        <label
          key={key}
          className="flex items-center justify-between gap-4 py-1.5 text-sm text-zinc-900"
        >
          {label}
          <Toggle
            checked={conversation[key]}
            disabled={saving.has(key)}
            onChange={(on) => void change(key, on)}
            label={label}
          />
        </label>
      ))}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
