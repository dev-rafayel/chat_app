'use client';

import { useState } from 'react';
import { requestResetCode } from '@/lib/api';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';
import type { EmailStepProps } from './types';

// ask for the email, request a code
export function EmailStep({ onSent }: EmailStepProps) {
  const [email, setEmail] = useState('');
  const { error, loading, run } = useSubmit();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      const { resendAfterSeconds } = await requestResetCode(email);
      // the server answers the same whether the email exists or not,
      // so we always move on to the code screen
      onSent(email.trim().toLowerCase(), resendAfterSeconds);
    });
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <FormError message={error} />

      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      <button type="submit" disabled={loading} className={styles.button}>
        {loading ? 'Sending...' : 'Send code'}
      </button>
    </form>
  );
}
