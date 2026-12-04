import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer } from 'ws';
import { logger } from '../../utils/logger.js';
import { addConnection, removeConnection } from './connections.js';
import { CLOSE_CODES, MAX_PAYLOAD_BYTES } from './constants.js';
import { startHeartbeat, trackHeartbeat } from './heartbeat.js';
import { handleMessage } from './ws.handlers.js';

export function createWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, maxPayload: MAX_PAYLOAD_BYTES });

  wss.on('connection', (ws, req) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      logger.warn('connection rejected: missing userId');
      ws.close(CLOSE_CODES.POLICY_VIOLATION, 'User ID is required');
      return;
    }

    addConnection(userId, ws);
    trackHeartbeat(ws);

    ws.on('message', (data) => handleMessage(ws, userId, data));
    ws.on('close', () => removeConnection(userId, ws));
    ws.on('error', (error) =>
      logger.error({ userId, err: error }, 'websocket error'),
    );
  });

  startHeartbeat(wss);

  return wss;
}

function getUserIdFromRequest(req: IncomingMessage): string | null {
  const query = req.url?.split('?')[1] ?? '';
  return new URLSearchParams(query).get('userId');
}
