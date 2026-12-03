import express from 'express';
import { env } from './config/env.js';
import { setupWebSocketServer } from './ws.js';
import { logger } from './logger.js';

const app = express();

const server = app.listen(env.WS_GATEWAY_PORT, () => {
  logger.info({ port: env.WS_GATEWAY_PORT }, 'ws-gateway listening');
});

const wss = setupWebSocketServer(server);

function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');

  for (const ws of wss.clients) {
    ws.close(1001, 'Server shutting down');
  }
  wss.close(() => {
    server.close(() => process.exit(0));
  });

  setTimeout(() => process.exit(1), 5_000).unref();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
