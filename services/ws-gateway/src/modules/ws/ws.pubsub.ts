import {
  DELIVER_CHANNEL,
  type DeliverMessage,
  type ServerEvent,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis, redisSubscriber } from '../../utils/redis.js';
import { sendEventToUser } from './connections.js';

// Hands an event to every gateway; the one holding `to`'s sockets delivers it.
// (`to` may be connected to another gateway, so we can't just send it here.)
export async function publishToUser(
  to: string,
  event: ServerEvent,
): Promise<void> {
  const message: DeliverMessage = { to, event };
  await redis.publish(DELIVER_CHANNEL, JSON.stringify(message));
}

// Events are published on ws:deliver (by chat, and by gateways for typing);
// every gateway hears them and sends them to the user's local sockets.
export async function startDelivery(): Promise<void> {
  redisSubscriber.on('message', (channel, raw) => {
    if (channel !== DELIVER_CHANNEL) {
      return;
    }

    const message = parseDeliverMessage(raw);
    if (!message) {
      logger.error({ raw }, 'invalid delivery message');
      return;
    }

    const tabs = sendEventToUser(message.to, message.event);
    // every gateway hears every event: only the one holding the user's
    // sockets logs it. typing comes every few seconds while typing: debug.
    if (tabs > 0) {
      const level = message.event.type === 'typing' ? 'debug' : 'info';
      logger[level](
        { event: message.event.type, to: message.to, tabs },
        'event delivered',
      );
    }
  });

  await redisSubscriber.subscribe(DELIVER_CHANNEL);
  logger.info({ channel: DELIVER_CHANNEL }, 'subscribed to delivery channel');
}

// raw text from Redis -> a checked DeliverMessage, or null if anything is wrong
function parseDeliverMessage(raw: string): DeliverMessage | null {
  let message: DeliverMessage;
  try {
    message = JSON.parse(raw) as DeliverMessage;
  } catch {
    return null;
  }

  // JSON.parse also accepts null, 5, {}...: check the shape before using it
  if (
    typeof message?.to !== 'string' ||
    typeof message?.event?.type !== 'string'
  ) {
    return null;
  }
  return message;
}
