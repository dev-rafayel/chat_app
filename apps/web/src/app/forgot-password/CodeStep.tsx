'use client';

import { useState } from 'react';
import { requestResetCode, verifyResetCode } from '@/lib/api';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import { useCountdown } from '@/lib/hooks/common/useCountdown';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';
import type { CodeStepProps } from './types';

// enter the 6-digit code from the email
export function CodeStep({
  email,
  resendAfterSeconds,
  onVerified,
  onChangeEmail,
}: CodeStepProps) {
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const { error, loading, run } = useSubmit();
  // starts counting as soon as this screen opens (a code was just sent)
  const { secondsLeft, start } = useCountdown(resendAfterSeconds);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      await verifyResetCode(email, code); // throws on a wrong/expired code
      onVerified(code);
    });
  }

  function handleResend() {
    setResent(false);
    setCode('');
    run(async () => {
      const res = await requestResetCode(email); // a new code replaces the old one
      setResent(true);
      start(res.resendAfterSeconds); // wait again before the next resend
    });
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <FormError message={error} />
      {resent && !error && (
        <p role="status" className={styles.success}>
          A new code has been sent.
        </p>
      )}

      <Field
        id="code"
        label="Code"
        inputMode="numeric" // number keyboard on phones
        autoComplete="one-time-code" // phones can autofill it from the email/SMS
        required
        autoFocus
        pattern="\d{6}"
        maxLength={6}
        value={code}
        // keep digits only
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        hint="6 digits"
      />

      <button type="submit" disabled={loading} className={styles.button}>
        {loading ? 'Checking...' : 'Verify code'}
      </button>

      <div className={styles.actions}>
        <button type="button" onClick={onChangeEmail} className={styles.textButton}>
          Use a different email
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={loading || secondsLeft > 0}
          className={styles.textButton}
        >
          {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
        </button>
      </div>
    </form>
  );
}
