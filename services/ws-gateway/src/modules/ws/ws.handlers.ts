import type { RawData, WebSocket } from 'ws';
import { z } from 'zod';
import { clientEventSchema, type SendMessageEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { sendError } from './connections.js';
import { publishToUser } from './ws.pubsub.js';

export function handleMessage(
  ws: WebSocket,
  userId: string,
  data: RawData,
): void {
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
  publishToUser(event.to, {
    type: 'message.new',
    from: userId,
    body: event.body,
  }).catch((err) =>
    logger.error({ err, from: userId, to: event.to }, 'publish failed'),
  );
}
