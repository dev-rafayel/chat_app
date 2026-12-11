'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Spinner } from '@/components/ui/Spinner';
import { styles } from '@/components/auth/styles';

// The page the activation email links to: /activate?token=...
// It POSTs the token (a GET link must not activate anything: mail scanners
// open links), which activates the account AND signs in, then opens the chat.
export default function ActivatePage() {
  // useSearchParams needs a Suspense boundary above it
  return (
    <Suspense fallback={<Spinner />}>
      <Activate />
    </Suspense>
  );
}

// One request per token, even if the effect runs twice (React Strict Mode
// does that in dev): the token is single-use, so a second POST would fail
// and show "invalid link" although the first one worked.
const requests = new Map<string, Promise<void>>();

function Activate() {
  const token = useSearchParams().get('token');
  const { activate } = useAuth();
  const router = useRouter();
  // the link didn't work (unknown, used or expired): show the explanation
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;

    let request = requests.get(token);
    if (!request) {
      request = activate(token);
      requests.set(token, request);
    }

    let cancelled = false;
    request
      .then(() => {
        if (!cancelled) router.replace('/chat');
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, activate, router]);

  if (token && !failed) {
    return <Spinner />; // activating…
  }

  return (
    <AuthLayout
      title="Activation link not valid"
      subtitle="It may have expired or been used already."
      footer={{ text: 'Account already active?', href: '/login', linkLabel: 'Sign in' }}
    >
      <div className={styles.form}>
        <p className={styles.hint}>
          Sign in to get a new link: if your account isn&apos;t activated yet,
          you can resend the email from there. Accounts not activated within
          24 hours are removed, so you may need to register again.
        </p>
      </div>
    </AuthLayout>
  );
}
