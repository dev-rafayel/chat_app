import type { RequestOptions } from '../types';
import { ApiError } from '../apiError';
import { logger } from '../logger';
import { getAccessToken, refreshSession } from '../session';
import { LOAD_TIMEOUT_MS } from './constants';

// The one way the web app talks to the servers: api() sends a request
// (JSON or a file), renews the session once on a 401, and turns errors into
// ApiError. The endpoints are in the other files of lib/api, by feature

function send(path: string, options: RequestOptions, token?: string) {
  const headers: Record<string, string> = {};
  // a Blob (a photo) is sent as it is, with its own type; anything else as JSON
  const raw = options.body instanceof Blob ? options.body : null;
  if (raw) headers['Content-Type'] = raw.type;
  else if (options.body !== undefined)
    headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const method = options.method ?? 'GET';
  return fetch(path, {
    method,
    headers,
    // reads: given up after LOAD_TIMEOUT_MS (a TimeoutError, like offline)
    signal: method === 'GET' ? AbortSignal.timeout(LOAD_TIMEOUT_MS) : undefined,
    body:
      raw ??
      (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });
}

export async function api<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  // the request never got an answer (offline, Next dev server down):
  // the backend never saw it, so only the browser can report it
  const sendLogged = async (token?: string) => {
    try {
      return await send(path, options, token);
    } catch (err) {
      logger.error('network error', {
        method,
        path,
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  };

  let res = await sendLogged(options.token);

  // The access token expired (15 min): renew it once and retry once.
  // Only for requests that sent a token, so login/refresh themselves never loop.
  if (res.status === 401 && options.token) {
    // another request may already have renewed it while this one was in flight
    const latest = getAccessToken();
    const token =
      latest && latest !== options.token
        ? latest
        : (await refreshSession())?.accessToken;

    // no token = the session is over; the 401 below ends up in the caller,
    // and AuthProvider has already switched to "logged out"
    if (token) res = await sendLogged(token);
  }

  // 5xx: a server bug, or the proxy couldn't reach a service (e.g. auth not
  // running). 4xx are normal app flow (401 → refresh, 404 → empty chat).
  if (res.status >= 500) {
    logger.error('api error', { method, path, status: res.status });
  }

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
