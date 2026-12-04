import { createApp } from './app.js';
import { env } from './config/env.js';
import { CLOSE_CODES, SHUTDOWN_TIMEOUT_MS } from './modules/ws/constants.js';
import { createWebSocketServer } from './modules/ws/ws.server.js';
import { logger } from './utils/logger.js';

const server = createApp().listen(env.WS_GATEWAY_PORT, () => {
  logger.info({ port: env.WS_GATEWAY_PORT }, 'ws-gateway listening');
});

const wss = createWebSocketServer(server);

function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');

  for (const ws of wss.clients) {
    ws.close(CLOSE_CODES.GOING_AWAY, 'Server shutting down');
  }
  wss.close(() => {
    server.close(() => process.exit(0));
  });

  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
