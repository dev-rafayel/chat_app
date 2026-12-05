import {
  DELIVER_CHANNEL,
  type DeliverMessage,
  type ServerEvent,
} from '@chat/shared';
import { redis } from './redis.js';

// Hands an event to the ws-gateways: every gateway hears it,
// the one holding `to`'s sockets sends it to that user's tabs.
export async function publishToUser(
  to: string,
  event: ServerEvent,
): Promise<void> {
  const message: DeliverMessage = { to, event };
  await redis.publish(DELIVER_CHANNEL, JSON.stringify(message));
}
