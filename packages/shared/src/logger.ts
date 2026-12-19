import { pino, type Logger, type TransportTargetOptions } from 'pino';

export type { Logger };

export interface LoggerOptions {
  level: string;
  // dev: human-readable lines in the terminal; otherwise JSON lines
  pretty: boolean;
  // set = also ship every log to Better Stack (from the source's settings page)
  betterStack?: { sourceToken: string; endpoint: string };
}

// One logger per service, all with the same shape: tagged with `service`,
// printed to the terminal, and optionally shipped to Better Stack.
// Its own subpath (@chat/shared/logger), not in index.ts: the web app imports
// index.ts, and pino must not end up in the browser bundle.
export function createLogger(service: string, opts: LoggerOptions): Logger {
  // each target runs in a worker thread, so writing logs never blocks requests
  const targets: TransportTargetOptions[] = [
    opts.pretty
      ? {
          target: 'pino-pretty',
          level: opts.level,
          // [2026-12-11 01:31:04.637] in this machine's timezone
          options: { translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l' },
        }
      : // plain JSON to stdout (fd 1), as pino does without a transport
        { target: 'pino/file', level: opts.level, options: { destination: 1 } },
  ];

  if (opts.betterStack) {
    targets.push({
      target: '@logtail/pino',
      level: opts.level,
      options: {
        sourceToken: opts.betterStack.sourceToken,
        options: { endpoint: opts.betterStack.endpoint },
      },
    });
  }

  return pino({
    base: { service },
    level: opts.level,
    transport: { targets },
  });
}

// A service's logger from its environment (see baseEnvSchema in
// @chat/shared/server): pretty in development, Better Stack when both of
// its settings are there
export function createServiceLogger(
  service: string,
  env: {
    LOG_LEVEL: string;
    NODE_ENV: string;
    BETTER_STACK_SOURCE_TOKEN?: string;
    BETTER_STACK_INGESTING_HOST?: string;
  },
): Logger {
  return createLogger(service, {
    level: env.LOG_LEVEL,
    pretty: env.NODE_ENV === 'development',
    betterStack:
      env.BETTER_STACK_SOURCE_TOKEN && env.BETTER_STACK_INGESTING_HOST
        ? {
            sourceToken: env.BETTER_STACK_SOURCE_TOKEN,
            endpoint: `https://${env.BETTER_STACK_INGESTING_HOST}`,
          }
        : undefined,
  });
}
