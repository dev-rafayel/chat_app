import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type RawData } from 'ws';
import { addConnection, removeConnection, sendMessageToUser } from './connections.js';
import { startHeartbeat, trackHeartbeat } from './heartbeat.js';

export function setupWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws, req) => {
    const userId = getUserIdFromRequest(req);
    if (!userId) {
      console.error('User ID is missing in the WebSocket connection request.');
      ws.close(1008, 'User ID is required');
      return;
    }

    addConnection(userId, ws);
    trackHeartbeat(ws);

    ws.on('message', (data) => handleMessage(userId, data));
    ws.on('close', () => removeConnection(userId, ws));
    ws.on('error', (error) => console.error(`WebSocket error for ${userId}:`, error));
  });

  startHeartbeat(wss);

  return wss;
}

function getUserIdFromRequest(req: IncomingMessage): string | null {
  const query = req.url?.split('?')[1] ?? '';
  return new URLSearchParams(query).get('userId');
}

function handleMessage(userId: string, data: RawData): void {
  console.log(`Received message from ${userId}: ${data}`);

  let parsed;
  try {
    parsed = JSON.parse(data.toString());
  } catch {
    console.error(`Invalid JSON from ${userId}`);
    return;
  }

  sendMessageToUser(parsed.to, JSON.stringify({ from: userId, text: parsed.text }));
}
