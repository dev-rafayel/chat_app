'use client';

import { useEffect, useState } from 'react';
import { getProfile, updateVisibility } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import type { Visibility } from '@/lib/types';
import type { VisibilitySettingProps } from './types';
import { VISIBILITY_OPTIONS, VISIBILITY_SETTINGS } from './constants';

// Settings → Privacy → Phone number / Birthday: who sees it in your contact
// info. The auth service enforces it: for 'nobody' it never sends it to
// anyone else (hiding it only here could be read in DevTools)
export function VisibilitySetting({
  accessToken,
  field,
}: VisibilitySettingProps) {
  const { title, label } = VISIBILITY_SETTINGS[field];
  // null = still loading
  const [value, setValue] = useState<Visibility | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getProfile(accessToken)
      .then(({ user }) => setValue(user[field]))
      .catch((err) => setError(getErrorMessage(err)));
  }, [accessToken, field]);

  // the choice moves at once; if saving fails it moves back
  async function change(next: Visibility) {
    const before = value;
    setValue(next);
    setSaving(true);
    setError(null);
    try {
      await updateVisibility(accessToken, field, next);
      logger.info('visibility changed', { field, value: next });
    } catch (err) {
      setValue(before);
      setError(getErrorMessage(err));
      logger.warn('visibility change failed', errorContext(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mx-auto mt-6 max-w-md">
      <h3 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">
        {title}
      </h3>
      <fieldset
        disabled={value === null || saving}
        className="mt-2 rounded-lg border border-line px-4 py-3 disabled:opacity-60"
      >
        <legend className="sr-only">{label}</legend>
        <p className="text-sm font-medium text-fg">{label}</p>
        <div className="mt-2 flex flex-col gap-1.5">
          {VISIBILITY_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-2 text-sm text-secondary"
            >
              <input
                type="radio"
                name={field}
                value={option.value}
                checked={value === option.value}
                onChange={() => void change(option.value)}
                className="h-4 w-4 accent-accent"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="mt-2 px-1 text-sm text-danger">{error}</p>}
    </section>
  );
}
