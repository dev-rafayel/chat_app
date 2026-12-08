import { and, eq, isNull, sql } from 'drizzle-orm';
import type {
  ChatMessage,
  EditMessageInput,
  MessageUpdatedEvent,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { conversationParticipants, messages } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';
import { toChatMessage } from './messages.mapper.js';

// PATCH /messages/:messageId: save the new text, then tell both people live
export async function editMessage(
  authorId: string,
  messageId: string,
  input: EditMessageInput,
): Promise<ChatMessage> {
  const message = await saveEdit(authorId, messageId, input);
  await deliverMessageUpdated(message);
  return message;
}

// Changes the text of a message. Only its author can, and not a deleted one;
// anything else is a 404 (one query, and nothing leaks about other messages).
async function saveEdit(
  authorId: string,
  messageId: string,
  { body }: EditMessageInput,
): Promise<ChatMessage> {
  const [edited] = await db
    .update(messages)
    .set({ body, editedAt: sql`now()` })
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.authorId, authorId),
        isNull(messages.deletedAt),
      ),
    )
    .returning();

  if (!edited) {
    throw new AppError(MESSAGE_NOT_FOUND, 404);
  }
  return toChatMessage(edited);
}

// To both people in the chat: the other one, and the author's other tabs.
// Only logged if it fails: the edit is saved and shows in the history.
async function deliverMessageUpdated(message: ChatMessage): Promise<void> {
  const event: MessageUpdatedEvent = { type: 'message.updated', message };

  try {
    const participants = await db
      .select({ userId: conversationParticipants.userId })
      .from(conversationParticipants)
      .where(
        eq(conversationParticipants.conversationId, message.conversationId),
      );

    const results = await Promise.allSettled(
      participants.map(({ userId }) => publishToUser(userId, event)),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('message.updated publish failed:', result.reason);
      }
    }
  } catch (err) {
    console.error('message.updated delivery failed:', err);
  }
}
