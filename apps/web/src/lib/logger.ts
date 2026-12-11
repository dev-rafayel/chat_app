import { Logtail } from '@logtail/browser';
import { ApiError } from './apiError';

// Browser logs → Better Stack (source "chat-web"). Off when the env vars are
// missing (e.g. a teammate without a token), and never runs on the server.
// The token is public once bundled: it must be the browser source's token.
// Each log also gets the page url and browser info from @logtail/browser,
// and anything still queued is sent when the page is closed.

const token = process.env.NEXT_PUBLIC_BETTER_STACK_TOKEN;
const host = process.env.NEXT_PUBLIC_BETTER_STACK_INGESTING_HOST;

const logtail =
  typeof window !== 'undefined' && token && host
    ? new Logtail(token, {
        endpoint: `https://${host}`,
        ignoreExceptions: true, // a failed log upload must never break the app
      })
    : null;

type LogContext = Record<string, string | number | boolean | null | undefined>;

// Only for things the server can't see: browser crashes, requests that
// failed or never arrived, socket drops. Not clicks or renders.
export const logger = {
  debug: (message: string, context?: LogContext) =>
    void logtail?.debug(message, context),
  info: (message: string, context?: LogContext) =>
    void logtail?.info(message, context),
  warn: (message: string, context?: LogContext) =>
    void logtail?.warn(message, context),
  error: (message: string, context?: LogContext) =>
    void logtail?.error(message, context),
};

// what went wrong, as log fields: the HTTP status for an API error
// (none = the request got no answer), plus the message
export function errorContext(err: unknown): LogContext {
  return {
    status: err instanceof ApiError ? err.status : undefined,
    error: err instanceof Error ? err.message : String(err),
  };
}
