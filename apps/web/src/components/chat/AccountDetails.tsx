'use client';

import { useEffect, useState } from 'react';
import { getProfile, updateAccount } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { useSubmit } from '@/lib/hooks/useSubmit';
import { updateSessionUser } from '@/lib/session';
import type { Profile } from '@/lib/types';
import { NOT_SET_TEXT, PROFILE_LOADING_TEXT } from '@/constants';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { PhoneField } from '@/components/auth/PhoneField';
import { styles } from '@/components/auth/styles';
import type {
  AccountDetailsProps,
  AccountField,
  AccountRowProps,
} from './types';

// Settings → Account: your username and phone. Click a row to change it;
// the form opens in its place. The server checks the rules and "taken".
export function AccountDetails({ accessToken }: AccountDetailsProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AccountField | null>(null);
  const [draft, setDraft] = useState('');
  const { error, loading, run } = useSubmit();

  // the phone isn't in the login user: load the profile once
  useEffect(() => {
    getProfile(accessToken)
      .then((res) => setProfile(res.user))
      .catch((err) => setLoadError(getErrorMessage(err)));
  }, [accessToken]);

  function startEdit(field: AccountField) {
    if (!profile) return;
    setDraft(field === 'username' ? profile.username : (profile.phone ?? ''));
    setEditing(field);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing) return;
    run(async () => {
      const changes =
        editing === 'username' ? { username: draft } : { phone: draft };
      const { user } = await updateAccount(accessToken, changes);
      setProfile(user);
      // the sidebar header shows @username: update the logged-in user too
      updateSessionUser({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      });
      setEditing(null);
    });
  }

  if (editing) {
    return (
      <form onSubmit={handleSubmit} className={styles.form}>
        <FormError message={error} />
        {editing === 'username' ? (
          <Field
            id="username"
            label="Username"
            autoComplete="username"
            required
            autoFocus
            minLength={3}
            maxLength={32}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            hint="3-32 letters, digits or _"
          />
        ) : (
          <PhoneField phone={draft} onPhoneChange={setDraft} autoFocus />
        )}
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className={styles.textButton}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`${styles.button} px-5`}
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
        <AccountRow
          label="Username"
          value={profile ? `@${profile.username}` : PROFILE_LOADING_TEXT}
          disabled={!profile}
          onClick={() => startEdit('username')}
        />
        <AccountRow
          label="Phone"
          value={
            profile ? (profile.phone ?? NOT_SET_TEXT) : PROFILE_LOADING_TEXT
          }
          disabled={!profile}
          onClick={() => startEdit('phone')}
        />
      </div>
      {loadError && <p className="mt-2 text-sm text-red-600">{loadError}</p>}
    </div>
  );
}

// label and value on the left, a visible "Edit" on the right
function AccountRow({ label, value, disabled, onClick }: AccountRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-zinc-500">{label}</span>
        <span className="truncate text-sm text-zinc-900">{value}</span>
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={`Edit ${label.toLowerCase()}`}
        className="shrink-0 rounded-md px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:text-zinc-400 disabled:hover:bg-transparent"
      >
        Edit
      </button>
    </div>
  );
}
