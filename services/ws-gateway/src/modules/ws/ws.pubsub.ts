import { DELIVER_CHANNEL, type DeliverMessage } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { sendEventToUser } from './connections.js';

// Events are published on ws:deliver by other services (e.g. chat);
// every gateway hears them and sends them to the user's local sockets.
export async function startDelivery(): Promise<void> {
  redisSubscriber.on('message', (channel, raw) => {
    if (channel !== DELIVER_CHANNEL) {
      return;
    }

    let message: DeliverMessage;
    try {
      message = JSON.parse(raw) as DeliverMessage;
    } catch (err) {
      logger.error({ err, raw }, 'invalid delivery message');
      return;
    }

    // JSON.parse also accepts null, 5, {}...: check the shape before using it
    if (
      typeof message?.to !== 'string' ||
      typeof message?.event?.type !== 'string'
    ) {
      logger.error({ raw }, 'invalid delivery message');
      return;
    }

    sendEventToUser(message.to, message.event);
  });

  await redisSubscriber.subscribe(DELIVER_CHANNEL);
  logger.info({ channel: DELIVER_CHANNEL }, 'subscribed to delivery channel');
}
