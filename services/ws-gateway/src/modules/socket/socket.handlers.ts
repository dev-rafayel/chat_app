import type { RawData, WebSocket } from 'ws';
import { clientEventSchema, type ClientEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { sendError } from './socket.connections.js';
import { handlePresenceSubscribe } from '../presence/presence.watch.js';
import { handleTyping } from '../typing/typing.service.js';

// Every frame a client sends: check it, then hand it to its handler.
// A bad one gets an INVALID_EVENT error back; the socket stays open.
export function handleMessage(
  ws: WebSocket,
  userId: string,
  data: RawData,
  isBinary: boolean,
): void {
  const event = parseClientEvent(data, isBinary);
  if (!event) {
    logger.warn({ userId }, 'client event rejected: invalid');
    sendError(ws, 'INVALID_EVENT', 'Invalid event');
    return;
  }

  switch (event.type) {
    case 'typing':
      void handleTyping(ws, userId, event); // catches its own errors
      break;
    case 'presence.subscribe':
      void handlePresenceSubscribe(ws, userId, event); // catches its own errors
      break;
    default:
      event satisfies never; // a client event without a case → compile error
  }
}

// text frame -> JSON -> a checked ClientEvent, or null if anything is wrong
function parseClientEvent(
  data: RawData,
  isBinary: boolean,
): ClientEvent | null {
  if (isBinary) {
    return null;
  }

  let json: unknown;
  try {
    json = JSON.parse(data.toString());
  } catch {
    return null;
  }

  const result = clientEventSchema.safeParse(json);
  return result.success ? result.data : null;
}
