import type { WebSocket } from 'ws';
import { logger } from '../../utils/logger.js';
import { sendError } from './connections.js';

// The socket is receive-only for now: messages are sent with
// POST /messages (chat service), which saves them
// and publishes them on ws:deliver for the gateways to deliver.
export function handleMessage(ws: WebSocket, userId: string): void {
  logger.warn({ userId }, 'client event rejected: socket is receive-only');
  sendError(ws, 'INVALID_EVENT', 'Send messages with POST /messages');
}
