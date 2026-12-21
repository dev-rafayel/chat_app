'use client';

import { useEffect, useState } from 'react';
import { getProfile, updatePrivacy } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import type { PrivacyPanelProps } from './types';
import { SHOW_ONLINE_LABEL, SHOW_ONLINE_HINT } from './constants';
import { BlockedList } from './BlockedList';
import { GroupAddSetting } from './GroupAddSetting';
import { VisibilitySetting } from './VisibilitySetting';
import { PanelHeader } from './PanelHeader';
import { Toggle } from './Toggle';

// Settings → Privacy, on the right side: whether others see when you're
// online, who sees your phone number and your birthday, who can add you
// to groups, and the people you blocked. The
// servers enforce them, not this page.
export function PrivacyPanel({ accessToken, onClose }: PrivacyPanelProps) {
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
        <div className="mx-auto flex max-w-md items-center justify-between gap-4 rounded-lg border border-line px-4 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-medium text-fg">
              {SHOW_ONLINE_LABEL}
            </span>
            <span className="text-xs text-muted">{SHOW_ONLINE_HINT}</span>
          </span>
          <Toggle
            checked={showOnline ?? true}
            disabled={showOnline === null || saving}
            onChange={change}
            label={SHOW_ONLINE_LABEL}
          />
        </div>
        {error && (
          <p className="mx-auto mt-2 max-w-md text-sm text-danger">{error}</p>
        )}

        <VisibilitySetting accessToken={accessToken} field="phoneVisibility" />
        <VisibilitySetting
          accessToken={accessToken}
          field="birthdayVisibility"
        />
        <GroupAddSetting accessToken={accessToken} />
        <BlockedList accessToken={accessToken} />
      </div>
    </div>
  );
}
