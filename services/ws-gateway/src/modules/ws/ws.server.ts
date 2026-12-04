import type { Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { logger } from '../../utils/logger.js';
import { addConnection, removeConnection } from './connections.js';
import { CLOSE_CODES, MAX_PAYLOAD_BYTES } from './constants.js';
import { startHeartbeat, trackHeartbeat } from './heartbeat.js';
import { authenticate } from './ws.auth.js';
import { handleMessage } from './ws.handlers.js';
import { startTicketCleanup } from './ws.tickets.js';

export function createWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, maxPayload: MAX_PAYLOAD_BYTES });

  wss.on('connection', (ws, req) => {
    const user = authenticate(req);
    if (!user) {
      logger.warn('connection rejected: unauthorized');
      ws.close(CLOSE_CODES.POLICY_VIOLATION, 'Unauthorized');
      return;
    }
    const { userId } = user;

    addConnection(userId, ws);
    trackHeartbeat(ws);

    ws.on('message', (data) => handleMessage(ws, userId, data));
    ws.on('close', () => removeConnection(userId, ws));
    ws.on('error', (error) =>
      logger.error({ userId, err: error }, 'websocket error'),
    );
  });

  startHeartbeat(wss);
  startTicketCleanup(wss);

  return wss;
}
