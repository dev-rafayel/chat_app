import { and, eq, isNull, sql } from 'drizzle-orm';
import type {
  ChatMessage,
  EditMessageInput,
  MessageUpdatedEvent,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { memberOf } from '../conversations/membership.js';
import { db } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
} from '../../db/schema.js';
import { publishToParticipants } from '../../utils/deliver.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';
import { toChatMessageWithReply } from './replies.service.js';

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
  { body, mentionIds }: EditMessageInput,
): Promise<ChatMessage> {
  const [edited] = await db
    .update(messages)
    .set({
      body,
      editedAt: sql`now()`,
      ...(mentionIds && { mentionIds: mentionedMembers(mentionIds, authorId) }),
    })
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.authorId, authorId),
        eq(messages.kind, 'text'), // "X added Y" lines can't be edited
        // still in the chat (not removed from the group)
        memberOf(messages.conversationId, authorId),
        isNull(messages.deletedAt),
      ),
    )
    .returning();

  if (!edited) {
    throw new AppError(MESSAGE_NOT_FOUND, 404);
  }
  // the quote too: message.updated replaces the whole message on screen
  return toChatMessageWithReply(db, edited);
}

// To both people in the chat: the other one, and the author's other tabs.
async function deliverMessageUpdated(message: ChatMessage): Promise<void> {
  const event: MessageUpdatedEvent = { type: 'message.updated', message };
  await publishToParticipants(message.conversationId, event);
}

// SQL for the new mention_ids: the given ids that are members of this
// message's group, without the author. NULL for none, or in a direct chat
function mentionedMembers(mentionIds: string[], authorId: string) {
  if (mentionIds.length === 0) return sql`NULL`;
  return sql`(
    SELECT array_agg(DISTINCT ${conversationParticipants.userId})
    FROM ${conversationParticipants}
    JOIN ${conversations}
      ON ${conversations.id} = ${conversationParticipants.conversationId}
    WHERE ${conversationParticipants.conversationId} = ${messages.conversationId}
      AND ${conversations.type} = 'group'
      AND ${conversationParticipants.removedLineId} IS NULL
      AND ${conversationParticipants.userId} <> ${authorId}
      AND ${conversationParticipants.userId} = ANY(${sql`ARRAY[${sql.join(
        mentionIds.map((id) => sql`${id}`),
        sql`, `,
      )}]::uuid[]`})
  )`;
}
