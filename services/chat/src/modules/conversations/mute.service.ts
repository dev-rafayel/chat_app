import { and, eq, inArray } from 'drizzle-orm';
import type { ConversationMutedEvent, MuteInput } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx } from '../../db/client.js';
import { conversationParticipants } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { CONVERSATION_NOT_FOUND } from '../messages/messages.constants.js';
import { isMember } from './membership.js';

// PUT /conversations/:conversationId/mute: turn this chat's notifications
// off (or on) for you. Only you see it; your other tabs are told live.
// 404 if you're not in it (or the admin removed you: nothing to mute)
export async function setMuted(
  myId: string,
  conversationId: string,
  { muted }: MuteInput,
): Promise<void> {
  const [row] = await db
    .update(conversationParticipants)
    .set({ muted })
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        eq(conversationParticipants.userId, myId),
        isMember,
      ),
    )
    .returning({ muted: conversationParticipants.muted });
  if (!row) throw new AppError(CONVERSATION_NOT_FOUND, 404);

  const event: ConversationMutedEvent = {
    type: 'conversation.muted',
    conversationId,
    muted,
  };
  await publishToUser(myId, event);
}

// which of `userIds` muted this chat (for the message.created event)
export async function findMutedIds(
  executor: DbOrTx,
  conversationId: string,
  userIds: string[],
): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await executor
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        inArray(conversationParticipants.userId, userIds),
        eq(conversationParticipants.muted, true),
      ),
    );
  return rows.map((r) => r.userId);
}

// did this person mute this chat? (no reaction notifications then)
export async function isMuted(
  executor: DbOrTx,
  conversationId: string,
  userId: string,
): Promise<boolean> {
  return (await findMutedIds(executor, conversationId, [userId])).length > 0;
}
