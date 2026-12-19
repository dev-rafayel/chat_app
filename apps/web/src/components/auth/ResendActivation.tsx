'use client';

import { useState } from 'react';
import { resendActivation } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { useCountdown } from '@/lib/hooks/common/useCountdown';
import { ACTIVATION_RESEND_SECONDS } from '@/constants';
import { styles } from './styles';
import type { ResendActivationProps } from './types';

// "Didn't get it? Resend" with a cooldown (the server sends at most one email
// a minute anyway). justSent: an email went out a moment ago (right after
// registering), so start with the button waiting.
export function ResendActivation({ email, justSent }: ResendActivationProps) {
  const { secondsLeft, start } = useCountdown(
    justSent ? ACTIVATION_RESEND_SECONDS : 0,
  );
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    setSending(true);
    setError(null);
    try {
      const { message } = await resendActivation(email);
      setNotice(message);
      start(ACTIVATION_RESEND_SECONDS);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {notice && <p className={styles.success}>{notice}</p>}
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <span className={styles.hint}>Didn&apos;t get the email?</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={sending || secondsLeft > 0}
          className={styles.textButton}
        >
          {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend email'}
        </button>
      </div>
    </div>
  );
}
