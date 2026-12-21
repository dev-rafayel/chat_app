import { ApiError } from './apiError';

// Turns any caught error into a message for the banner.
export function getErrorMessage(err: unknown): string {
  return err instanceof ApiError
    ? err.message
    : "Couldn't connect. Check your connection and try again.";
}

// The backend's 400 answer has details like [{ path: 'body.username', message: '...' }].
// Turn that into { username: '...' } so each message can sit under its own input.
// F = the form's field names, e.g. 'username' | 'password'.
export function toFieldErrors<F extends string>(
  err: unknown,
): Partial<Record<F, string>> {
  const result: Partial<Record<F, string>> = {};
  if (!(err instanceof ApiError) || !Array.isArray(err.details)) return result;

  for (const d of err.details) {
    const field = String(d?.path ?? '').replace('body.', '') as F;
    if (field && !result[field]) result[field] = d.message;
  }
  return result;
}
