import {
  DELIVER_CHANNEL,
  type DeliverMessage,
  type ServerEvent,
} from '@chat/shared';
import { redis } from './redis.js';
import { logger } from './logger.js';

// Hands an event to the ws-gateways: every gateway hears it,
// the one holding `to`'s sockets sends it to that user's tabs.
export async function publishToUser(
  to: string,
  event: ServerEvent,
): Promise<void> {
  const message: DeliverMessage = { to, event };
  // how many gateways heard it (0 = none running: nobody gets it live)
  const gateways = await redis.publish(DELIVER_CHANNEL, JSON.stringify(message));
  logger.debug({ event: event.type, to, gateways }, 'event published');
}

// For events whose change is already saved: if Redis fails, only log it.
// The user sees the change after a reload, so it's not worth failing for.
export async function publishToUserSafe(
  to: string,
  event: ServerEvent,
): Promise<void> {
  try {
    await publishToUser(to, event);
  } catch (err) {
    logger.error({ err, event: event.type, to }, 'publish failed');
  }
}
