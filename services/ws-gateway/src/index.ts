import express from 'express';
import { setupWebSocketServer } from './ws.js';

const PORT = Number(process.env.WS_GATEWAY_PORT ?? 4003);

const app = express();

const server = app.listen(PORT, () => {
  console.log(`WS Gateway listening on port ${PORT}`);
});

setupWebSocketServer(server);
