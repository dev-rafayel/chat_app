'use client';

import { useState } from 'react';
import { changePassword } from '@/lib/api';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import type { ChangePasswordFormProps } from './types';
import { PASSWORDS_DONT_MATCH_TEXT } from './constants';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';

// Settings → Account: current password, new one twice. The server checks
// the current one; "twice" is only checked here (it needs it once).
export function ChangePasswordForm({
  accessToken,
  onDone,
  onCancel,
}: ChangePasswordFormProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const { error, setError, loading, run } = useSubmit();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (next !== confirm) {
      setError(PASSWORDS_DONT_MATCH_TEXT);
      return;
    }
    run(async () => {
      await changePassword(accessToken, current, next);
      onDone();
    });
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <FormError message={error} />

      <Field
        id="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
      />
      <Field
        id="newPassword"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={50}
        value={next}
        onChange={(e) => setNext(e.target.value)}
        hint="At least 8 characters"
      />
      <Field
        id="confirmPassword"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        required
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />

      <div className={styles.actions}>
        <button type="button" onClick={onCancel} className={styles.textButton}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className={`${styles.button} px-5`}
        >
          {loading ? 'Saving...' : 'Change password'}
        </button>
      </div>
    </form>
  );
}
