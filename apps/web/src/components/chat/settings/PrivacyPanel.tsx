'use client';

import { useEffect, useState } from 'react';
import { getProfile, updatePrivacy } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { SHOW_ONLINE_HINT, SHOW_ONLINE_LABEL } from '@/constants';
import { BlockedList } from './BlockedList';
import { PanelHeader } from './PanelHeader';
import { Toggle } from './Toggle';
import type { PrivacyPanelProps } from '../types';

// Settings → Privacy, on the right side: whether others see when you're
// online, and the people you blocked. The servers enforce both, not this page.
export function PrivacyPanel({
  accessToken,
  blockedIds,
  onUnblock,
  onClose,
}: PrivacyPanelProps) {
  // null = still loading your current setting
  const [showOnline, setShowOnline] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // load the current value once when the panel opens
  useEffect(() => {
    getProfile(accessToken)
      .then((res) => setShowOnline(res.user.showOnline))
      .catch((err) => setError(getErrorMessage(err)));
  }, [accessToken]);

  // The switch moves at once; if saving fails it moves back. Disabled while
  // saving, so two requests are never in flight at once.
  async function change(next: boolean) {
    setShowOnline(next);
    setSaving(true);
    setError(null);
    try {
      await updatePrivacy(accessToken, next);
    } catch (err) {
      setShowOnline(!next);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Privacy" onClose={onClose} />

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto flex max-w-md items-center justify-between gap-4 rounded-lg border border-zinc-200 px-4 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-medium text-zinc-900">
              {SHOW_ONLINE_LABEL}
            </span>
            <span className="text-xs text-zinc-500">{SHOW_ONLINE_HINT}</span>
          </span>
          <Toggle
            checked={showOnline ?? true}
            disabled={showOnline === null || saving}
            onChange={change}
            label={SHOW_ONLINE_LABEL}
          />
        </div>
        {error && (
          <p className="mx-auto mt-2 max-w-md text-sm text-red-600">{error}</p>
        )}

        <BlockedList
          accessToken={accessToken}
          ids={blockedIds}
          onUnblock={onUnblock}
        />
      </div>
    </div>
  );
}
