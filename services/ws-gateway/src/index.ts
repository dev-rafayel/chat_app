import express from 'express';
import { env } from './config/env.js';
import { setupWebSocketServer } from './ws.js';

const app = express();

const server = app.listen(env.WS_GATEWAY_PORT, () => {
  console.log(`WS Gateway listening on port ${env.WS_GATEWAY_PORT}`);
});

setupWebSocketServer(server);
