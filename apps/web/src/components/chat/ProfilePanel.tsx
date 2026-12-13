'use client';

import { useEffect, useState } from 'react';
import { getProfile } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { nameOf } from '@/lib/users';
import type { Profile } from '@/lib/types';
import {
  JOINED_DATE_FORMAT,
  NOT_SET_TEXT,
  PROFILE_LOADING_TEXT,
} from '@/constants';
import { Avatar } from './Avatar';
import type { ProfilePanelProps, ProfileRowProps } from './types';

// Your profile, on the right side (where a chat is shown).
// Opened from the row in the Settings tab; × closes it.
export function ProfilePanel({ user, accessToken, onClose }: ProfilePanelProps) {
  const name = nameOf(user);
  // email, phone, join date: the user from login doesn't have them
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  // load them once when the panel opens
  useEffect(() => {
    getProfile(accessToken)
      .then((res) => setProfile(res.user))
      .catch((err) => setError(getErrorMessage(err)));
  }, [accessToken]);

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-zinc-900">Profile</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile"
          className="rounded-md px-2 py-1 text-lg leading-none text-zinc-500 hover:bg-zinc-100"
        >
          ×
        </button>
      </header>

      <div className="flex flex-1 flex-col items-center gap-6 overflow-y-auto p-8">
        <div className="flex flex-col items-center gap-3">
          <Avatar name={name} size="lg" />
          <div className="text-center">
            <p className="text-xl font-semibold text-zinc-900">{name}</p>
            <p className="text-sm text-zinc-500">@{user.username}</p>
          </div>
        </div>

        {/* "…" in each row until the profile arrives: same height, no shift */}
        <dl className="w-full max-w-md divide-y divide-zinc-100 rounded-lg border border-zinc-200">
          <ProfileRow
            label="Email"
            value={profile ? profile.email : PROFILE_LOADING_TEXT}
          />
          <ProfileRow
            label="Phone"
            value={
              profile ? (profile.phone ?? NOT_SET_TEXT) : PROFILE_LOADING_TEXT
            }
          />
          <ProfileRow
            label="Joined"
            value={
              profile
                ? new Date(profile.createdAt).toLocaleDateString(
                    undefined,
                    JOINED_DATE_FORMAT,
                  )
                : PROFILE_LOADING_TEXT
            }
          />
        </dl>

        {error && <p className="text-center text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

// one line of the list: label on the left, value on the right
function ProfileRow({ label, value }: ProfileRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="text-sm text-zinc-500">{label}</dt>
      {/* title: a long value is cut with "…"; hovering shows all of it */}
      <dd title={value} className="min-w-0 truncate text-sm text-zinc-900">
        {value}
      </dd>
    </div>
  );
}
