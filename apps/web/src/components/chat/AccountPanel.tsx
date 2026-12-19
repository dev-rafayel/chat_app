'use client';

import { useState } from 'react';
import { PASSWORD_CHANGED_TEXT } from '@/constants';
import { styles } from '@/components/auth/styles';
import { AccountDetails } from './AccountDetails';
import { ChangePasswordForm } from './ChangePasswordForm';
import { DeleteAccountForm } from './DeleteAccountForm';
import { PanelHeader } from './PanelHeader';
import type { AccountPanelProps } from './types';

// Settings → Account, on the right side: username and phone, Change
// password, Log out, and Delete account.
export function AccountPanel({
  accessToken,
  onLogout,
  onClose,
}: AccountPanelProps) {
  // the form opens under its row; "changed" shows the success line
  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  const [deleting, setDeleting] = useState(false); // its form is open

  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Account" onClose={onClose} />

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 overflow-y-auto p-4">
        <AccountDetails accessToken={accessToken} />

        {changing ? (
          <ChangePasswordForm
            accessToken={accessToken}
            onDone={() => {
              setChanging(false);
              setChanged(true);
            }}
            onCancel={() => setChanging(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setChanged(false);
              setChanging(true);
            }}
            className="flex w-full rounded-lg border border-zinc-200 px-4 py-3 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-50"
          >
            Change password
          </button>
        )}
        {changed && (
          <p role="status" className={styles.success}>
            {PASSWORD_CHANGED_TEXT}
          </p>
        )}

        {/* red: it ends the session, it doesn't open anything */}
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full rounded-lg border border-zinc-200 px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
        >
          Log out
        </button>

        {/* last, apart from the rest: it can't be undone from the app */}
        <div className="mt-6">
          {deleting ? (
            <DeleteAccountForm
              accessToken={accessToken}
              onDeleted={onLogout}
              onCancel={() => setDeleting(false)}
            />
          ) : (
            <button
              type="button"
              onClick={() => setDeleting(true)}
              className="flex w-full rounded-lg px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Delete account
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
