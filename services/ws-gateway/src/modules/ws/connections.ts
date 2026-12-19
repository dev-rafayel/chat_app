import { WebSocket } from 'ws';
import type { ServerErrorCode, ServerEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';

const connections = new Map<string, Set<WebSocket>>();

export function addConnection(userId: string, ws: WebSocket): void {
  let sockets = connections.get(userId);
  if (!sockets) {
    sockets = new Set<WebSocket>();
    connections.set(userId, sockets);
  }
  sockets.add(ws);
  logger.info({ userId, sockets: sockets.size }, 'user connected');
}

export function removeConnection(userId: string, ws: WebSocket): void {
  const sockets = connections.get(userId);
  sockets?.delete(ws);
  if (sockets?.size === 0) {
    connections.delete(userId);
  }
  logger.info({ userId, sockets: sockets?.size ?? 0 }, 'user disconnected');
}

// Ends every tab of this user here (e.g. their account was deleted).
// Each close runs the normal close handler: presence, watches.
export function closeUserSockets(
  userId: string,
  code: number,
  reason: string,
): void {
  for (const ws of connections.get(userId) ?? []) {
    ws.close(code, reason);
  }
}

export function countConnections(userId: string): number {
  return connections.get(userId)?.size ?? 0;
}

export function getConnectedUserIds(): string[] {
  return [...connections.keys()];
}

export function sendEvent(ws: WebSocket, event: ServerEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

export function sendError(
  ws: WebSocket,
  code: ServerErrorCode,
  message: string,
): void {
  sendEvent(ws, { type: 'error', code, message });
}

// returns how many of the user's sockets (tabs) on THIS gateway got it
export function sendEventToUser(userId: string, event: ServerEvent): number {
  const sockets = connections.get(userId);
  if (!sockets) {
    return 0;
  }

  for (const socket of sockets) {
    sendEvent(socket, event);
  }
  return sockets.size;
}
