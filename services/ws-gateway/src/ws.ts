import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import { z } from 'zod';
import {
  clientEventSchema,
  type SendMessageEvent,
  type ServerErrorEvent,
  type ServerEvent,
} from '@chat/shared';
import {
  addConnection,
  removeConnection,
  sendMessageToUser,
} from './connections.js';
import { startHeartbeat, trackHeartbeat } from './heartbeat.js';
import { logger } from './logger.js';

const MAX_PAYLOAD = 16 * 1024;

export function setupWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, maxPayload: MAX_PAYLOAD });

  wss.on('connection', (ws, req) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      logger.warn('connection rejected: missing userId');
      ws.close(1008, 'User ID is required');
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

function handleMessage(ws: WebSocket, userId: string, data: RawData): void {
  let json: unknown;
  try {
    json = JSON.parse(data.toString());
  } catch {
    logger.warn({ userId }, 'invalid JSON');
    sendError(ws, 'INVALID_JSON', 'Message must be valid JSON');
    return;
  }

  const result = clientEventSchema.safeParse(json);
  if (!result.success) {
    logger.warn({ userId }, 'invalid event');
    sendError(ws, 'INVALID_EVENT', z.prettifyError(result.error));
    return;
  }

  const event = result.data;
  switch (event.type) {
    case 'message.send':
      handleSendMessage(userId, event);
      break;
  }
}

function handleSendMessage(userId: string, event: SendMessageEvent): void {
  logger.debug({ from: userId, to: event.to }, 'message sent');
  sendMessageToUser(event.to, {
    type: 'message.new',
    from: userId,
    body: event.body,
  });
}

function sendEvent(ws: WebSocket, event: ServerEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function sendError(
  ws: WebSocket,
  code: ServerErrorEvent['code'],
  message: string,
): void {
  sendEvent(ws, { type: 'error', code, message });
}
