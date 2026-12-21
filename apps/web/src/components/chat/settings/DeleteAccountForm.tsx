'use client';

import { useState } from 'react';
import { deleteAccount } from '@/lib/api';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import { DELETE_ACCOUNT_WARNING } from './constants';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';
import type { DeleteAccountFormProps } from './types';

// Settings → Account: says what happens, asks for the password (the server
// checks it), then deletes. onDeleted logs out locally.
export function DeleteAccountForm({
  accessToken,
  onDeleted,
  onCancel,
}: DeleteAccountFormProps) {
  const [password, setPassword] = useState('');
  const { error, loading, run } = useSubmit();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      await deleteAccount(accessToken, password);
      onDeleted();
    });
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <p className="text-sm text-secondary">{DELETE_ACCOUNT_WARNING}</p>
      <FormError message={error} />
      <Field
        id="deletePassword"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className={styles.actions}>
        <button type="button" onClick={onCancel} className={styles.textButton}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="h-11 rounded-lg bg-danger px-5 text-sm font-semibold text-white hover:bg-danger-hover disabled:opacity-60"
        >
          {loading ? 'Deleting...' : 'Delete account'}
        </button>
      </div>
    </form>
  );
}
