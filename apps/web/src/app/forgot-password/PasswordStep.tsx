'use client';

import { useState } from 'react';
import { resetPassword } from '@/lib/api';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';
import type { PasswordStepProps } from './types';

// choose a new password
export function PasswordStep({ email, code, onDone, onStartOver }: PasswordStepProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const { error, setError, loading, run } = useSubmit();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // checked in the browser only: the server just needs the password once
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    run(async () => {
      // the code is sent again: the server re-checks it and uses it up
      await resetPassword(email, code, password);
      onDone();
    });
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <FormError message={error} />

      <Field
        id="newPassword"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        autoFocus
        minLength={8}
        maxLength={50}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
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

      <button type="submit" disabled={loading} className={styles.button}>
        {loading ? 'Saving...' : 'Save new password'}
      </button>

      {/* the code expires after a few minutes; then the user needs a new one */}
      {error && (
        <button type="button" onClick={onStartOver} className={styles.textButton}>
          Code expired? Start over
        </button>
      )}
    </form>
  );
}
