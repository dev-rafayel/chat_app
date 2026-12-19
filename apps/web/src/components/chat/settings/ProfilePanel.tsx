'use client';

import { useEffect, useRef, useState } from 'react';
import { getProfile, removeAvatar, uploadAvatar } from '@/lib/api';
import { squarePhoto } from '@/lib/avatar/avatarPhoto';
import { updateSessionUser } from '@/lib/session';
import { getErrorMessage } from '@/lib/formErrors';
import { nameOf } from '@/lib/users';
import type { Profile } from '@/lib/types';
import type { ProfilePanelProps, ProfileRowProps } from './types';
import {
  REMOVE_AVATAR_CONFIRM_TEXT,
  PROFILE_LOADING_TEXT,
  NOT_SET_TEXT,
  JOINED_DATE_FORMAT,
} from './constants';
import { Avatar } from '../common/Avatar';
import { PanelHeader } from './PanelHeader';

// Your profile, on the right side (where a chat is shown).
// Opened from the row in the Settings tab; × closes it.
export function ProfilePanel({
  user,
  accessToken,
  onClose,
  onLogout,
}: ProfilePanelProps) {
  const name = nameOf(user);
  // email, phone, join date: the user from login doesn't have them
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  // the sidebar, Settings row and this panel all read the session user
  function applyUser(next: Profile) {
    setProfile(next);
    updateSessionUser({
      id: next.id,
      username: next.username,
      displayName: next.displayName,
      avatarUrl: next.avatarUrl,
    });
  }

  async function changePhoto(run: () => Promise<{ user: Profile }>) {
    setPhotoBusy(true);
    setError(null);
    try {
      applyUser((await run()).user);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  }

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // picking the same file again fires onChange again
    if (!file) return;
    void changePhoto(async () =>
      uploadAvatar(accessToken, await squarePhoto(file)),
    );
  }

  function handleRemove() {
    if (!window.confirm(REMOVE_AVATAR_CONFIRM_TEXT)) return;
    void changePhoto(() => removeAvatar(accessToken));
  }

  // load them once when the panel opens
  useEffect(() => {
    getProfile(accessToken)
      .then((res) => setProfile(res.user))
      .catch((err) => setError(getErrorMessage(err)));
  }, [accessToken]);

  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Profile" onClose={onClose} />

      <div className="flex flex-1 flex-col items-center gap-6 overflow-y-auto p-8">
        <div className="flex flex-col items-center gap-3">
          {/* the photo is a button: clicking it picks a new one */}
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={photoBusy}
            aria-label="Change profile photo"
            className={`rounded-full transition-opacity hover:opacity-90 ${photoBusy ? 'opacity-50' : ''}`}
          >
            <Avatar name={name} size="lg" src={user.avatarUrl} />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePick}
          />
          <span className="flex gap-2 text-sm">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={photoBusy}
              className="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
            >
              {photoBusy
                ? 'Saving…'
                : user.avatarUrl
                  ? 'Change photo'
                  : 'Add photo'}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={photoBusy}
                className="rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Remove
              </button>
            )}
          </span>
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

        {/* same width as the card above; red: it ends the session */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full max-w-md rounded-lg border border-zinc-200 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Log out
        </button>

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
