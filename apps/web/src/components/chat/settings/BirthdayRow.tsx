'use client';

import { useState } from 'react';
import { updateBirthday } from '@/lib/api';
import { daysInMonth, formatBirthday } from '@/lib/birthday/birthday';
import { getErrorMessage } from '@/lib/formErrors';
import type { Birthday } from '@/lib/types';
import type { BirthdayRowProps } from './types';
import { NOT_SET_TEXT, PROFILE_LOADING_TEXT } from './constants';

// month names in the viewer's language: "January" …
const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2000, i, 1, 12)).toLocaleDateString(undefined, {
    month: 'long',
    timeZone: 'UTC',
  }),
);
const THIS_YEAR = new Date().getFullYear();
// newest first, like Telegram's picker
const YEARS = Array.from(
  { length: THIS_YEAR - 1900 + 1 },
  (_, i) => THIS_YEAR - i,
);

const selectClass =
  'rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-fg';

// Settings → Profile → Birthday: shows it ("March 14, 1998 (28 years
// old)"); Edit opens day / month / year pickers in the row (the year can be
// left out, like Telegram). Remove clears it. Who sees it is in Privacy
export function BirthdayRow({
  accessToken,
  profile,
  onSaved,
}: BirthdayRowProps) {
  // the pickers' values while editing; null = not editing
  const [draft, setDraft] = useState<{
    day: number;
    month: number;
    year: number | null;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = profile
    ? (formatBirthday(profile) ?? NOT_SET_TEXT)
    : PROFILE_LOADING_TEXT;
  const isSet = !!profile?.birthDay;

  function startEditing() {
    setError(null);
    setDraft({
      day: profile?.birthDay ?? 1,
      month: profile?.birthMonth ?? 1,
      year: profile?.birthYear ?? null,
    });
  }

  async function save(birthday: Birthday | null) {
    setSaving(true);
    setError(null);
    try {
      onSaved((await updateBirthday(accessToken, birthday)).user);
      setDraft(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // a new month / year can have fewer days: Mar 31 -> Feb 29 (or 28)
  function pick(next: Partial<NonNullable<typeof draft>>) {
    if (!draft) return;
    const merged = { ...draft, ...next };
    const max = daysInMonth(merged.month, merged.year ?? undefined);
    setDraft({ ...merged, day: Math.min(merged.day, max) });
  }

  if (!draft) {
    return (
      <div className="flex items-center justify-between gap-4 px-4 py-3">
        <dt className="text-sm text-muted">Birthday</dt>
        <dd className="flex min-w-0 items-center gap-2">
          <span title={shown} className="min-w-0 truncate text-sm text-fg">
            {shown}
          </span>
          {profile && (
            <button
              type="button"
              onClick={startEditing}
              className="shrink-0 rounded-md px-2 py-0.5 text-sm font-medium text-accent hover:bg-accent-soft"
            >
              {isSet ? 'Edit' : 'Add'}
            </button>
          )}
        </dd>
      </div>
    );
  }

  const days = daysInMonth(draft.month, draft.year ?? undefined);
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <dt className="text-sm text-muted">Birthday</dt>
      <dd className="flex flex-col gap-3">
        <span className="flex flex-wrap gap-2">
          <select
            aria-label="Day"
            value={draft.day}
            onChange={(e) => pick({ day: Number(e.target.value) })}
            className={selectClass}
          >
            {Array.from({ length: days }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <select
            aria-label="Month"
            value={draft.month}
            onChange={(e) => pick({ month: Number(e.target.value) })}
            className={selectClass}
          >
            {MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          {/* "" = no year: only the day and month are shown to others */}
          <select
            aria-label="Year (optional)"
            value={draft.year ?? ''}
            onChange={(e) =>
              pick({ year: e.target.value ? Number(e.target.value) : null })
            }
            className={selectClass}
          >
            <option value="">No year</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </span>
        {error && <p className="text-sm text-danger">{error}</p>}
        <span className="flex gap-2 text-sm">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void save({
                day: draft.day,
                month: draft.month,
                ...(draft.year ? { year: draft.year } : {}),
              })
            }
            className="rounded-md bg-accent px-3 py-1.5 font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setDraft(null)}
            className="rounded-md px-3 py-1.5 font-medium text-secondary hover:bg-fill disabled:opacity-50"
          >
            Cancel
          </button>
          {isSet && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save(null)}
              className="ml-auto rounded-md px-3 py-1.5 font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </span>
      </dd>
    </div>
  );
}
