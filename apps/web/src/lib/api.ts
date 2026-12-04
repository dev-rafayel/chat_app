import type { RequestOptions, AuthResponse, User } from './types';
import { ApiError } from './apiError';

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T; // e.g. logout: success, no body

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // our backend's errorHandler always answers { error: { message, details? } }
    throw new ApiError(
      data?.error?.message ?? 'Something went wrong',
      res.status,
      data?.error?.details,
    );
  }

  return data as T;
}

// auth endpoints

export function register(
  username: string,
  displayName: string,
  password: string,
) {
  return api<{ user: User }>('/auth/register', {
    method: 'POST',
    body: {
      username,
      displayName,
      password,
    },
  });
}

export function login(username: string, password: string) {
  return api<AuthResponse>('/auth/login', {
    method: 'GET',
    body: { username, password },
  });
}

export function logout() {
  return api<void>('/auth/logout', {
    method: 'POST',
  });
}

export function refresh() {
  return api<AuthResponse>('/auth/refresh', {
    method: 'POST',
  });
}

export function me(accessToken: string) {
  return api<AuthResponse>('/auth/me', {
    method: 'POST',
    body: {
      token: accessToken,
    },
  });
}
