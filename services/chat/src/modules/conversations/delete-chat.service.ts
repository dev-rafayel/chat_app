import { and, desc, eq, sql } from 'drizzle-orm';
import type { ConversationClearedEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
} from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { conversationReadEvent } from '../messages/messages.events.js';
import { CONVERSATION_NOT_FOUND } from '../messages/messages.constants.js';
import { CANNOT_DELETE_GROUP } from './conversations.constants.js';

// DELETE /conversations/:conversationId: "Delete chat" for a direct chat,
// only for you. Its messages stay (the other person still has them); you
// see only the ones written after this. It leaves your list until someone
// writes again. 404 if it isn't yours, 400 for a group (leave it instead)
export async function deleteChat(
  myId: string,
  conversationId: string,
): Promise<void> {
  const deleted = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ type: conversations.type })
      .from(conversationParticipants)
      .innerJoin(
        conversations,
        eq(conversations.id, conversationParticipants.conversationId),
      )
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, myId),
        ),
      );
    if (!row) throw new AppError(CONVERSATION_NOT_FOUND, 404);
    if (row.type !== 'direct') throw new AppError(CANNOT_DELETE_GROUP, 400);

    const [newest] = await tx
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.id))
      .limit(1);
    if (!newest) return false; // no messages: it isn't in your list anyway

    // everything up to it is hidden, and read (so it isn't counted unread)
    await tx
      .update(conversationParticipants)
      .set({
        clearedUpTo: newest.id,
        lastReadMessageId: sql`GREATEST(coalesce(${conversationParticipants.lastReadMessageId}, ''), ${newest.id})`,
      })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, myId),
        ),
      );
    // the notification service clears this chat's notifications for you,
    // the same as when you read it
    await addToOutbox(
      tx,
      conversationReadEvent(myId, conversationId, newest.id),
    );
    return true;
  });
  if (!deleted) return;

  // after the commit: your other tabs drop it from the list too
  const event: ConversationClearedEvent = {
    type: 'conversation.cleared',
    conversationId,
  };
  await publishToUser(myId, event);
}
