import { WS_CLOSE_CODES } from '@chat/shared';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { SHUTDOWN_TIMEOUT_MS } from './constants.js';
import { clearPresence } from './modules/presence/presence.service.js';
import { createWebSocketServer } from './modules/socket/socket.server.js';
import { logger } from './utils/logger.js';
import { closeRedis } from './utils/redis.js';

const server = createApp().listen(env.WS_GATEWAY_PORT, () => {
  logger.info({ port: env.WS_GATEWAY_PORT }, 'ws-gateway listening');
});

const wss = createWebSocketServer(server);

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'shutting down');
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  try {
    await clearPresence();
  } catch (err) {
    logger.error({ err }, 'failed to clear presence');
  }

  for (const ws of wss.clients) {
    ws.close(WS_CLOSE_CODES.GOING_AWAY, 'Server shutting down');
  }
  wss.close(() => {
    server.close(() => {
      void closeRedis().finally(() => process.exit(0));
    });
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
