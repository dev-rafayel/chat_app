import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { MessageDeletedEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import {
  conversationParticipants,
  hiddenMessages,
  messages,
} from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';

// "Delete for me" (DELETE /messages/:messageId?for=me): hide a message from
// yourself only. Anyone in the chat can, for any text message (not just
// their own). Not in the chat / no such message: 404. Hiding it twice is
// fine (204 again).
export async function hideMessage(
  userId: string,
  messageId: string,
): Promise<void> {
  // the message, if this user is (or was) in its chat
  const [found] = await db
    .select({ conversationId: messages.conversationId })
    .from(messages)
    .innerJoin(
      conversationParticipants,
      and(
        eq(conversationParticipants.conversationId, messages.conversationId),
        eq(conversationParticipants.userId, userId),
      ),
    )
    .where(and(eq(messages.id, messageId), eq(messages.kind, 'text')));

  if (!found) {
    throw new AppError(MESSAGE_NOT_FOUND, 404);
  }

  await db
    .insert(hiddenMessages)
    .values({ messageId, userId })
    .onConflictDoNothing();

  // to this user only (all their tabs / devices): for them it's the same as
  // a deleted message, so the app needs nothing new to handle it
  const event: MessageDeletedEvent = {
    type: 'message.deleted',
    conversationId: found.conversationId,
    messageId,
  };
  await publishToUser(userId, event);
}

// a WHERE condition: messages.id isn't hidden by this user. For queries on
// `messages` (history, search, pins, the chat list's preview and unread
// count). One primary-key lookup per message.
export function notHiddenFor(userId: string): SQL {
  return sql`not exists (select 1 from ${hiddenMessages} where ${hiddenMessages.messageId} = ${messages.id} and ${hiddenMessages.userId} = ${userId})`;
}
