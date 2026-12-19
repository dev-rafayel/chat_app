import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { conversationParticipants, conversations } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { leaveGroup } from './conversations.service.js';

// Deleted accounts leave every group they're still in, as if they pressed
// Leave: the "<name> left" line, a new admin if needed, everyone told.
// Direct chats stay (the other person keeps the history, read-only).
// Safe to run again: a group already left isn't found.
export async function leaveGroupsOfDeleted(userIds: string[]): Promise<void> {
  try {
    const rows = await db
      .select({
        userId: conversationParticipants.userId,
        conversationId: conversationParticipants.conversationId,
      })
      .from(conversationParticipants)
      .innerJoin(
        conversations,
        eq(conversations.id, conversationParticipants.conversationId),
      )
      .where(
        and(
          inArray(conversationParticipants.userId, userIds),
          eq(conversations.type, 'group'),
        ),
      );

    // one at a time: one failing group doesn't stop the others
    for (const { userId, conversationId } of rows) {
      await leaveGroup(userId, conversationId).catch((err) =>
        logger.error(
          { err, userId, conversationId },
          'deleted user leave failed',
        ),
      );
    }
    if (rows.length > 0) {
      logger.info({ groups: rows.length }, 'deleted users left their groups');
    }
  } catch (err) {
    logger.error({ err }, 'deleted users: leaving groups failed');
  }
}
