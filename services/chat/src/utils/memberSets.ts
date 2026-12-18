import { conversationMembersKey } from '@chat/shared';
import { isMember } from '../modules/conversations/membership.js';
import { conversationParticipants } from '../db/schema.js';
import { db } from '../db/client.js';
import { logger } from './logger.js';
import { redis } from './redis.js';

// The gateway reads a chat's members from Redis (see conversationMembersKey)
// to deliver "typing". Postgres stays the source of truth: these are a copy.

// Call after the chat is committed. Only logged if it fails: messages still
// work, only typing in this chat is missing until the next chat restart.
export async function addMembersToSet(
  conversationId: string,
  userIds: string[],
): Promise<void> {
  try {
    await redis.sadd(conversationMembersKey(conversationId), ...userIds);
  } catch (err) {
    logger.error({ err, conversationId }, 'member set update failed');
  }
}

// Someone left: no more "typing" to or from them in this chat. Logged only,
// like addMembersToSet (a leftover id only means they could still see typing)
export async function removeMemberFromSet(
  conversationId: string,
  userId: string,
): Promise<void> {
  try {
    await redis.srem(conversationMembersKey(conversationId), userId);
  } catch (err) {
    logger.error({ err, conversationId }, 'member set update failed');
  }
}

// At startup: writes every chat's members, so chats made before this
// existed (or lost when Redis restarted) get typing too. SADD only adds,
// so running it again is safe. Reads everything at once: fine at this size;
// a big app would backfill once with a script instead.
export async function syncMemberSets(): Promise<void> {
  try {
    const rows = await db
      .select({
        conversationId: conversationParticipants.conversationId,
        userId: conversationParticipants.userId,
      })
      .from(conversationParticipants)
      .where(isMember); // not people the admin removed

    const pipeline = redis.pipeline();
    for (const { conversationId, userId } of rows) {
      pipeline.sadd(conversationMembersKey(conversationId), userId);
    }
    await pipeline.exec();
    logger.info({ members: rows.length }, 'member sets synced');
  } catch (err) {
    logger.error({ err }, 'member sets sync failed');
  }
}
