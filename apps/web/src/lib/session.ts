import type { AuthResponse } from './types';
import { ApiError } from './apiError';

// The logged-in session, kept OUTSIDE React so plain functions like api()
// can read the newest access token and renew it. AuthProvider subscribes
// to mirror it into React state.
export type Session = AuthResponse; // { user, accessToken }

let current: Session | null = null;
const listeners = new Set<(session: Session | null) => void>();

export function getAccessToken(): string | null {
  return current?.accessToken ?? null;
}

// the logged-in user's id (for code outside React, like the stores)
export function getMyId(): string | undefined {
  return current?.user.id;
}

// login, logout and every refresh go through here
export function setSession(session: Session | null) {
  current = session;
  listeners.forEach((listener) => listener(session));
}

// the logged-in user changed (e.g. picked a display name): same tokens,
// new user, and everyone subscribed re-renders with it
export function updateSessionUser(user: Session['user']) {
  if (current) setSession({ ...current, user });
}

export function subscribe(listener: (session: Session | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Plain fetch, not api(): api() calls refreshSession() on a 401,
// and a failing refresh must not try to refresh itself.
async function requestRefresh(): Promise<Session> {
  const res = await fetch('/auth/refresh', { method: 'POST' });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.message ?? 'Session expired', res.status);
  }
  return data as Session;
}

// Every refresh rotates the refresh cookie, and the server treats a reused
// cookie as theft (it revokes all sessions). So refreshes must never overlap:
//  - across tabs: a browser-wide lock. A tab that waits then sends the cookie
//    the previous tab just renewed (all tabs share cookies).
//  - within a tab: one shared in-flight promise (below), so many requests
//    hitting 401 at once, or Strict Mode's double effect, cause one refresh.
async function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    // the lock is held until fn's promise settles
    return await navigator.locks.request('auth-refresh', fn);
  }
  return fn(); // very old browsers: no cross-tab protection
}

let inflight: Promise<Session | null> | null = null;

// Renews the access token. Resolves to the new session, or to null when
// the refresh cookie is missing / expired / revoked (= logged out).
// Network errors are rethrown and leave the current session alone.
export function refreshSession(): Promise<Session | null> {
  inflight ??= withRefreshLock(requestRefresh)
    .then((session) => {
      setSession(session);
      return session;
    })
    .catch((err) => {
      if (err instanceof ApiError && err.status === 401) {
        setSession(null);
        return null;
      }
      throw err;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
