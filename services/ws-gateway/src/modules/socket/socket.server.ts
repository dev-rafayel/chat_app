import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { AccessTokenPayload } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import {
  addConnection,
  countConnections,
  removeConnection,
} from './socket.connections.js';
import { MAX_PAYLOAD_BYTES } from './socket.constants.js';
import { startHeartbeat, trackHeartbeat } from './socket.heartbeat.js';
import { authenticate } from './socket.auth.js';
import { handleMessage } from './socket.handlers.js';
import {
  cancelOffline,
  scheduleOffline,
  startPresenceRefresh,
  updatePresence,
} from '../presence/presence.service.js';
import {
  startPresenceListener,
  unwatchAll,
} from '../presence/presence.watch.js';
import { startDelivery } from '../delivery/delivery.service.js';
import { startDeletedUsersListener } from './socket.deleted.js';
import { isDeletedUser } from '../../utils/deletedUsers.js';

export function createWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  server.on('upgrade', (req, socket, head) => {
    void handleUpgrade(wss, req, socket, head);
  });

  startHeartbeat(wss);
  startPresenceRefresh(wss);
  startDelivery().catch((err) =>
    logger.error({ err }, 'failed to subscribe to delivery channel'),
  );
  startPresenceListener().catch((err) =>
    logger.error({ err }, 'failed to subscribe to presence channel'),
  );
  startDeletedUsersListener().catch((err) =>
    logger.error({ err }, 'failed to subscribe to deleted users channel'),
  );

  return wss;
}

async function handleUpgrade(
  wss: WebSocketServer,
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
): Promise<void> {
  socket.on('error', onSocketError);

  let user: AccessTokenPayload | null;
  let deleted = false;
  try {
    user = await authenticate(req);
    // a ticket made just before the account was deleted
    if (user) deleted = await isDeletedUser(user.userId);
  } catch (err) {
    logger.error({ err }, 'ticket check failed');
    rejectUpgrade(socket, 503, 'Service Unavailable');
    return;
  }

  if (!user) {
    logger.warn('connection rejected: unauthorized');
    rejectUpgrade(socket, 401, 'Unauthorized');
    return;
  }
  if (deleted) {
    logger.warn(
      { userId: user.userId },
      'connection rejected: account deleted',
    );
    rejectUpgrade(socket, 403, 'Forbidden');
    return;
  }

  socket.removeListener('error', onSocketError);
  wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, user));
}

function onSocketError(err: Error): void {
  logger.warn({ err }, 'socket error before websocket opened');
}

function rejectUpgrade(socket: Duplex, status: number, text: string): void {
  socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

function onConnection(ws: WebSocket, user: AccessTokenPayload): void {
  const { userId } = user;

  addConnection(userId, ws);
  // first tab here: they may have just come online, unless it's a reload
  // (still waiting to go offline: to everyone they never left)
  const wasLeaving = cancelOffline(userId);
  void updatePresence(userId, {
    announce: countConnections(userId) === 1 && !wasLeaving,
  });
  trackHeartbeat(ws);

  ws.on('message', (data, isBinary) =>
    handleMessage(ws, userId, data, isBinary),
  );
  ws.on('close', () => {
    removeConnection(userId, ws);
    // last tab here: offline in a few seconds, unless they come back
    if (countConnections(userId) === 0) {
      scheduleOffline(userId);
    } else {
      void updatePresence(userId);
    }
    unwatchAll(ws);
  });
  ws.on('error', (error) =>
    logger.error({ userId, err: error }, 'websocket error'),
  );
}
