'use client';

import { useEffect, useState } from 'react';
import type { GroupAddPolicy } from '@chat/shared';
import { getPrivacySettings, updatePrivacySettings } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import type { GroupAddSettingProps } from './types';
import { GROUP_ADD_LABEL, GROUP_ADD_OPTIONS } from './constants';

// Settings → Privacy → Groups: who can put you in a group. The chat
// service checks it when a group is made or people are added; someone it
// refuses only hears "can't be added", not why
export function GroupAddSetting({ accessToken }: GroupAddSettingProps) {
  // null = still loading
  const [value, setValue] = useState<GroupAddPolicy | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPrivacySettings(accessToken)
      .then(({ settings }) => setValue(settings.groupAdd))
      .catch((err) => setError(getErrorMessage(err)));
  }, [accessToken]);

  // the choice moves at once; if saving fails it moves back
  async function change(next: GroupAddPolicy) {
    const before = value;
    setValue(next);
    setSaving(true);
    setError(null);
    try {
      await updatePrivacySettings(accessToken, { groupAdd: next });
      logger.info('group add setting changed', { groupAdd: next });
    } catch (err) {
      setValue(before);
      setError(getErrorMessage(err));
      logger.warn('group add setting failed', errorContext(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto mt-6 max-w-md">
      <h3 className="px-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
        Groups
      </h3>
      <fieldset
        disabled={value === null || saving}
        className="mt-2 rounded-lg border border-zinc-200 px-4 py-3 disabled:opacity-60"
      >
        <legend className="sr-only">{GROUP_ADD_LABEL}</legend>
        <p className="text-sm font-medium text-zinc-900">{GROUP_ADD_LABEL}</p>
        <div className="mt-2 flex flex-col gap-1.5">
          {GROUP_ADD_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700"
            >
              <input
                type="radio"
                name="group-add"
                value={option.value}
                checked={value === option.value}
                onChange={() => void change(option.value)}
                className="h-4 w-4 accent-indigo-600"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="mt-2 px-1 text-sm text-red-600">{error}</p>}
    </section>
  );
}
