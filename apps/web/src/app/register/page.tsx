'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { register } from '@/lib/api';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { useAuth } from '@/context/AuthProvider';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { styles } from '@/components/auth/styles';
import type { RegisterField, RegisterFieldErrors } from './types';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      await register(username, displayName, email, password);
      // register only creates the account (no tokens), so log in right away
      await login(username, password);
      router.replace('/chat');
    } catch (err) {
      const perField = toFieldErrors<RegisterField>(err);
      setFieldErrors(perField);
      // a 400 shows its messages under the inputs; anything else (e.g. 409 "Username already taken" / "Email already registered") goes in the banner
      if (Object.keys(perField).length === 0) setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      footer={{ text: 'Already have an account?', href: '/login', linkLabel: 'Sign in' }}
    >
      <form onSubmit={handleSubmit} className={styles.form}>
        <FormError message={error} />

        <Field
          id="username"
          label="Username"
          autoComplete="username"
          required
          pattern="[A-Za-z0-9_]{3,32}"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          hint="3-32 characters: letters, digits or _"
          error={fieldErrors.username}
        />

        <Field
          id="displayName"
          label="Display name"
          autoComplete="name"
          required
          maxLength={32}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          error={fieldErrors.displayName}
        />

        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          hint="Used to reset your password"
          error={fieldErrors.email}
        />

        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={50}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters"
          error={fieldErrors.password}
        />

        <button type="submit" disabled={loading} className={styles.button}>
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
