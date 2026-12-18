import { and, eq, sql } from 'drizzle-orm';
import type { MessageDeletedEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { memberOf } from '../conversations/membership.js';
import { db } from '../../db/client.js';
import { conversations, messages } from '../../db/schema.js';
import { publishToParticipants } from '../../utils/deliver.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';
import { messageDeletedEvent } from './messages.events.js';

// DELETE /messages/:messageId: remove it, then tell both people live
export async function deleteMessage(
  authorId: string,
  messageId: string,
): Promise<void> {
  const conversationId = await removeMessage(authorId, messageId);

  const event: MessageDeletedEvent = {
    type: 'message.deleted',
    conversationId,
    messageId,
  };
  await publishToParticipants(conversationId, event);
}

// Hard delete: the row is gone for good. History paging still works
// (the cursor is "id < before", which doesn't need that row to exist).
// Only the author can; anything else (not found, not yours, already
// deleted) is a 404, like edit, so nothing leaks about other messages.
//
// One transaction with the conversation update below: the chat list never
// sees the message gone but last_message_at still pointing at it.
async function removeMessage(
  authorId: string,
  messageId: string,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(messages)
      .where(
        and(
          eq(messages.id, messageId),
          eq(messages.authorId, authorId),
          eq(messages.kind, 'text'), // "X added Y" lines stay
          // still in the chat (not removed from the group)
          memberOf(messages.conversationId, authorId),
        ),
      )
      .returning({ conversationId: messages.conversationId });

    if (!deleted) {
      throw new AppError(MESSAGE_NOT_FOUND, 404);
    }

    // the chat's time = its newest remaining message (NULL if none are left:
    // the chat list skips chats without messages, so it disappears there)
    await tx
      .update(conversations)
      .set({
        lastMessageAt: sql`(
          SELECT max(${messages.createdAt}) FROM ${messages}
          WHERE ${messages.conversationId} = ${deleted.conversationId}
        )`,
      })
      .where(eq(conversations.id, deleted.conversationId));

    await addToOutbox(
      tx,
      messageDeletedEvent(deleted.conversationId, messageId),
    );

    return deleted.conversationId;
  });
}
