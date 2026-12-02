import { WebSocket } from 'ws';

const connections = new Map<string, Set<WebSocket>>();

export function addConnection(userId: string, ws: WebSocket): void {
  let sockets = connections.get(userId);
  if (!sockets) {
    sockets = new Set<WebSocket>();
    connections.set(userId, sockets);
  }
  sockets.add(ws);
  console.log(`User ${userId} connected (${sockets.size} socket(s))`);
}

export function removeConnection(userId: string, ws: WebSocket): void {
  const sockets = connections.get(userId);
  sockets?.delete(ws);
  if (sockets?.size === 0) {
    connections.delete(userId);
  }
  console.log(`User ${userId} disconnected`);
}

export function sendMessageToUser(userId: string, message: string): void {
  const sockets = connections.get(userId);
  if (!sockets) {
    console.warn(`User ${userId} is offline, message not delivered`);
    return;
  }

  for (const socket of sockets) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(message);
    }
  }
}
