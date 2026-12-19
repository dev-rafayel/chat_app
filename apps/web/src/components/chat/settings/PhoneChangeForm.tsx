'use client';

import { useState } from 'react';
import { confirmPhoneChange, requestPhoneCode } from '@/lib/api';
import { useCountdown } from '@/lib/hooks/common/useCountdown';
import { useSubmit } from '@/lib/hooks/common/useSubmit';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { PhoneField } from '@/components/auth/PhoneField';
import { styles } from '@/components/auth/styles';
import type { PhoneChangeFormProps } from './types';

// A new phone number is saved only with a code emailed to you, so only you
// can change it:
// 1. the new number -> "Send code"
// 2. the code from the email -> "Confirm"
export function PhoneChangeForm({
  accessToken,
  currentPhone,
  onChanged,
  onCancel,
}: PhoneChangeFormProps) {
  const [phone, setPhone] = useState(currentPhone ?? '');
  // where the code went (your email, masked); null = still on step 1
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);
  const { error, setError, loading, run } = useSubmit();
  const { secondsLeft, start } = useCountdown();

  // step 1, and "Resend code" (a new code replaces the old one)
  function sendCode(again: boolean) {
    setResent(false);
    run(async () => {
      const res = await requestPhoneCode(accessToken, phone);
      setSentTo(res.maskedEmail);
      setCode('');
      setResent(again);
      start(res.resendAfterSeconds);
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!sentTo) {
      sendCode(false);
      return;
    }
    run(async () => {
      const { user } = await confirmPhoneChange(accessToken, code);
      onChanged(user);
    });
  }

  // back to step 1 (a typo in the number)
  function changeNumber() {
    setSentTo(null);
    setCode('');
    setResent(false);
    setError(null);
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      <FormError message={error} />

      {sentTo === null ? (
        <PhoneField phone={phone} onPhoneChange={setPhone} autoFocus />
      ) : (
        <>
          <p className="text-sm text-zinc-600">
            We emailed a code to{' '}
            <span className="font-medium text-zinc-900">{sentTo}</span>. It
            changes your number to{' '}
            <span className="font-medium text-zinc-900">{phone}</span>.
          </p>
          {resent && !error && (
            <p role="status" className={styles.success}>
              A new code has been sent.
            </p>
          )}
          <Field
            id="phone-code"
            label="Code"
            inputMode="numeric" // number keyboard on phones
            autoComplete="one-time-code"
            required
            autoFocus
            pattern="\d{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            hint="6 digits"
          />
          <div className={styles.actions}>
            <button
              type="button"
              onClick={changeNumber}
              className={styles.textButton}
            >
              Change number
            </button>
            <button
              type="button"
              onClick={() => sendCode(true)}
              disabled={loading || secondsLeft > 0}
              className={styles.textButton}
            >
              {secondsLeft > 0
                ? `Resend code in ${secondsLeft}s`
                : 'Resend code'}
            </button>
          </div>
        </>
      )}

      <div className={styles.actions}>
        <button type="button" onClick={onCancel} className={styles.textButton}>
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className={`${styles.button} px-5`}
        >
          {sentTo === null
            ? loading
              ? 'Sending...'
              : 'Send code'
            : loading
              ? 'Checking...'
              : 'Confirm'}
        </button>
      </div>
    </form>
  );
}
