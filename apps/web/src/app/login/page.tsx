'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ApiError } from '@/lib/apiError';
import { useAuth } from '@/context/AuthProvider';
import { useRouter } from 'next/navigation';
import { styles } from './styles';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setLoading(true);

    try {
      await login(username, password);
      router.replace('/chat');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Network error, is the auth service running?',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Sign in</h1>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}

          <div className={styles.field}>
            <label htmlFor="username" className={styles.label}>
              Username
            </label>
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className={styles.input}
            />
          </div>

          <button type="submit" disabled={loading} className={styles.button}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className={styles.footer}>
          New here?{' '}
          <Link href="/register" className={styles.link}>
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
