import type { WebSocket, WebSocketServer } from 'ws';
import { logger } from './logger.js';

const HEARTBEAT_INTERVAL = 30_000;
const alive = new Set<WebSocket>();

export function trackHeartbeat(ws: WebSocket): void {
  alive.add(ws);
  ws.on('pong', () => alive.add(ws));
  ws.on('close', () => alive.delete(ws));
}

export function startHeartbeat(wss: WebSocketServer): void {
  const interval = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        logger.info('heartbeat: terminating dead socket');
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
    }
  }, HEARTBEAT_INTERVAL);

  wss.on('close', () => clearInterval(interval));
}
