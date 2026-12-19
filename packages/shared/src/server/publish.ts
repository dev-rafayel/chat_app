import { DELIVER_CHANNEL } from '../ws/constants.js';
import type { DeliverMessage } from '../ws/types.js';
import type { ServerEvent } from '../ws/events.js';
import type { Logger } from '../logger.js';

// Anything with Redis's publish (an ioredis client). Only this method is
// needed, so shared doesn't depend on ioredis
type Publisher = {
  publish(channel: string, message: string): Promise<number>;
};

// How a service hands live events to the ws-gateways: every gateway hears
// them on DELIVER_CHANNEL, and the one holding the user's sockets sends the
// event to all their tabs
export function createPublisher(redis: Publisher, logger: Logger) {
  async function publishToUser(to: string, event: ServerEvent): Promise<void> {
    const message: DeliverMessage = { to, event };
    // how many gateways heard it (0 = none running: nobody gets it live)
    const gateways = await redis.publish(
      DELIVER_CHANNEL,
      JSON.stringify(message),
    );
    logger.debug({ event: event.type, to, gateways }, 'event published');
  }

  // For events whose change is already saved: if Redis fails, only log it.
  // The user sees the change after a reload, so it's not worth failing for.
  async function publishToUserSafe(
    to: string,
    event: ServerEvent,
  ): Promise<void> {
    try {
      await publishToUser(to, event);
    } catch (err) {
      logger.error({ err, event: event.type, to }, 'publish failed');
    }
  }

  return { publishToUser, publishToUserSafe };
}
