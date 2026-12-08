import {
  DELIVER_CHANNEL,
  type DeliverMessage,
  type ServerEvent,
} from '@chat/shared';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { conversationParticipants } from '../db/schema.js';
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

// To everyone in the conversation (the other person, and the actor's other
// tabs). Only logged if it fails: the change is saved and shows on reload.
export async function publishToParticipants(
  conversationId: string,
  event: ServerEvent,
): Promise<void> {
  try {
    const participants = await db
      .select({ userId: conversationParticipants.userId })
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversationId));

    const results = await Promise.allSettled(
      participants.map(({ userId }) => publishToUser(userId, event)),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        console.error(`${event.type} publish failed:`, result.reason);
      }
    }
  } catch (err) {
    console.error(`${event.type} delivery failed:`, err);
  }
}
