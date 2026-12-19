import type { ServerEvent } from '@chat/shared';
import { createPublisher } from '@chat/shared/server';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { conversationParticipants } from '../db/schema.js';
import { redis } from './redis.js';
import { logger } from './logger.js';
import { isMember } from '../modules/conversations/membership.js';

// Hands an event to the ws-gateways, which send it to the user's tabs
export const { publishToUser } = createPublisher(redis, logger);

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
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          isMember, // not people the admin removed
        ),
      );

    const results = await Promise.allSettled(
      participants.map(({ userId }) => publishToUser(userId, event)),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        logger.error(
          { err: result.reason, event: event.type, conversationId },
          'publish failed',
        );
      }
    }
  } catch (err) {
    logger.error({ err, event: event.type, conversationId }, 'delivery failed');
  }
}
