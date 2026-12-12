import { env } from './config/env.js';
import { createApp } from './app.js';
import { SHUTDOWN_TIMEOUT_MS } from './constants.js';
import {
  startConsumer,
  stopConsumer,
} from './modules/notifications/notifications.consumer.js';
import { startRetention } from './modules/notifications/notifications.retention.js';
import { logger } from './utils/logger.js';
import { redis } from './utils/redis.js';

const server = createApp().listen(env.NOTIFICATION_PORT, () => {
  logger.info({ port: env.NOTIFICATION_PORT }, 'notification listening');
});

void startConsumer();
startRetention();

// Ctrl+C / tsx watch restart / deploy: leave the Kafka group right away.
// Without it, Kafka waits ~30 s for this (gone) member before it gives the
// partitions to the new process: notifications look delayed.
let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) {
    logger.warn({ signal }, 'second signal, exiting now');
    process.exit(1);
  }
  stopping = true;
  logger.info({ signal }, 'shutting down');

  // something hangs (Kafka/Redis unreachable): don't wait forever
  setTimeout(() => {
    logger.error('shutdown timed out, exiting');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  // each step on its own: one failing doesn't skip the others
  const results: PromiseSettledResult<unknown>[] = [];
  results.push(...(await Promise.allSettled([
    stopConsumer(),
    // waits for requests in progress to finish
    new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    ),
  ])));
  // after the server: publishes started by its last requests still go out
  results.push(...(await Promise.allSettled([redis.quit()])));

  for (const result of results) {
    if (result.status === 'rejected') {
      logger.error({ err: result.reason }, 'shutdown step failed');
    }
  }
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
