import express from 'express';
import { env } from './config/env.js';
import { setupWebSocketServer } from './ws.js';

const app = express();

const server = app.listen(env.WS_GATEWAY_PORT, () => {
  console.log(`WS Gateway listening on port ${env.WS_GATEWAY_PORT}`);
});

const wss = setupWebSocketServer(server);

function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down...`);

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
