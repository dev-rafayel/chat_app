'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@/lib/types';
import type { AuthState } from './types';
import { login as loginRequest, logout as logoutRequest } from '@/lib/api';
import { refreshSession, setSession, subscribe } from '@/lib/session';

const AuthContext = createContext<AuthState | null>(null);

// Mirrors lib/session.ts into React state, so components re-render when the
// user logs in/out or the access token is renewed (on page load, or by api()
// after a 401).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribe((session) => {
      setUser(session?.user ?? null);
      setAccessToken(session?.accessToken ?? null);
    });

    // page load: restore the session from the refresh cookie.
    // refreshSession() shares one in-flight request, so Strict Mode's
    // second effect run waits for the same one instead of sending another.
    refreshSession()
      .catch(() => {}) // network error: stay logged out
      .finally(() => setLoading(false));

    return unsubscribe;
  }, []);

  async function login(username: string, password: string) {
    setSession(await loginRequest(username, password));
  }

  async function logout() {
    try {
      await logoutRequest();
    } finally {
      setSession(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, accessToken, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
