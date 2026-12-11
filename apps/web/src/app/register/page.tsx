'use client';

import { useState } from 'react';
import { register } from '@/lib/api';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Field } from '@/components/auth/Field';
import { FormError } from '@/components/auth/FormError';
import { PhoneField } from '@/components/auth/PhoneField';
import { ResendActivation } from '@/components/auth/ResendActivation';
import { styles } from '@/components/auth/styles';
import { DEFAULT_PHONE_COUNTRY } from '@/constants';
import type { RegisterField, RegisterFieldErrors } from './types';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(DEFAULT_PHONE_COUNTRY);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // set once registered: the address the activation link went to
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // checked here only: the server never sees the second copy
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: "Passwords don't match" });
      return;
    }

    setLoading(true);

    try {
      const { user } = await register({
        username,
        email,
        password,
        phone,
        country,
      });
      // not signed in yet: the account works once the emailed link is opened
      setSentTo(user.email ?? email);
    } catch (err) {
      const perField = toFieldErrors<RegisterField>(err);
      setFieldErrors(perField);
      // a 400 shows its messages under the inputs; anything else (e.g. 409 "Username already taken" / "Email already registered") goes in the banner
      if (Object.keys(perField).length === 0) setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={
          <>
            We sent an activation link to <strong>{sentTo}</strong>. Open it
            within 24 hours to activate your account and sign in.
          </>
        }
        footer={{ text: 'Already activated?', href: '/login', linkLabel: 'Sign in' }}
      >
        <div className={styles.form}>
          <ResendActivation email={sentTo} justSent />
        </div>
      </AuthLayout>
    );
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
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          hint="We'll send an activation link here"
          error={fieldErrors.email}
        />

        <PhoneField
          country={country}
          onCountryChange={setCountry}
          phone={phone}
          onPhoneChange={setPhone}
          error={fieldErrors.phone}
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

        <Field
          id="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
        />

        <button type="submit" disabled={loading} className={styles.button}>
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
