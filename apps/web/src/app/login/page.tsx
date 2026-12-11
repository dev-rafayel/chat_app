'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';
import { getErrorMessage } from '@/lib/formErrors';
import { ApiError } from '@/lib/apiError';
import { ACCOUNT_NOT_ACTIVATED_CODE } from '@/constants';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { ResendActivation } from '@/components/auth/ResendActivation';
import { styles } from '@/components/auth/styles';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // right password, but the account isn't activated: where the link went
  const [inactiveEmail, setInactiveEmail] = useState<string | null>(null);
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setInactiveEmail(null);
    setLoading(true);

    try {
      await login(username, password);
      router.replace('/chat');
    } catch (err) {
      const email = notActivatedEmail(err);
      if (email) setInactiveEmail(email);
      else setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      footer={{ text: 'New here?', href: '/register', linkLabel: 'Create an account' }}
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        <FormError message={error} />
        {inactiveEmail && (
          <>
            <p className={styles.error}>
              Your account isn&apos;t activated yet. Open the link we sent to your mail
            </p>
            <ResendActivation email={inactiveEmail} />
          </>
        )}

        <Field
          id="username"
          label="Username"
          autoComplete="username"
          required
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <Link href="/forgot-password" className={styles.forgotLink}>
          Forgot password?
        </Link>

        <button type="submit" disabled={loading} className={styles.button}>
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}

// the login 403 for an account that isn't activated carries
// { code: 'ACCOUNT_NOT_ACTIVATED', email }: the email, or null for other errors
function notActivatedEmail(err: unknown): string | null {
  if (!(err instanceof ApiError) || err.status !== 403) return null;
  const details = err.details as { code?: string; email?: string } | undefined;
  return details?.code === ACCOUNT_NOT_ACTIVATED_CODE && details.email
    ? details.email
    : null;
}
