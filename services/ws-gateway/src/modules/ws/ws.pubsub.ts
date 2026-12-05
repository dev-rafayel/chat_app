import type { ServerEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis, redisSubscriber } from '../../utils/redis.js';
import { sendEventToUser } from './connections.js';
import { DELIVER_CHANNEL } from './constants.js';
import type { DeliverMessage } from './ws.types.js';

export async function publishToUser(
  to: string,
  event: ServerEvent,
): Promise<void> {
  const message: DeliverMessage = { to, event };
  await redis.publish(DELIVER_CHANNEL, JSON.stringify(message));
}

export async function startDelivery(): Promise<void> {
  redisSubscriber.on('message', (channel, raw) => {
    if (channel !== DELIVER_CHANNEL) {
      return;
    }
    const { to, event } = JSON.parse(raw) as DeliverMessage;
    sendEventToUser(to, event);
  });

  await redisSubscriber.subscribe(DELIVER_CHANNEL);
  logger.info({ channel: DELIVER_CHANNEL }, 'subscribed to delivery channel');
}
