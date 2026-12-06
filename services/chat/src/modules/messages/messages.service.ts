import { and, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import type { ChatMessage, NewMessageEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { conversations, messages, type Message } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { findOrCreateConversation } from '../conversations/conversations.service.js';
import type { SendMessageRequest } from './messages.schemas.js';

// DB row -> the shape the API returns and the gateways deliver
export function toChatMessage(row: Message): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    authorId: row.authorId,
    body: row.body,
    clientMsgId: row.clientMsgId,
    createdAt: row.createdAt.toISOString(),
  };
}

// Saves a message to `toUserId`. All or nothing: the conversation is
// created together with its first message, and last_message_at is set
// so the chat shows up in GET /conversations.
// A retry with the same clientMsgId returns the saved message (created: false).
export async function saveMessage(
  authorId: string,
  input: SendMessageRequest,
): Promise<{ message: Message; created: boolean }> {
  return db.transaction(async (tx) => {
    const { conversation } = await findOrCreateConversation(
      tx,
      authorId,
      input.toUserId,
    );

    const [inserted] = await tx
      .insert(messages)
      .values({
        id: ulid(),
        conversationId: conversation.id,
        authorId,
        body: input.body,
        clientMsgId: input.clientMsgId,
      })
      .onConflictDoNothing({
        target: [messages.authorId, messages.clientMsgId],
      })
      .returning();

    if (!inserted) {
      // this author already sent this clientMsgId: a retry
      const [existing] = await tx
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.authorId, authorId),
            eq(messages.clientMsgId, input.clientMsgId),
          ),
        );

      if (existing!.conversationId !== conversation.id) {
        // same clientMsgId reused for another chat: a client bug
        throw new AppError('clientMsgId already used in another chat', 409);
      }
      return { message: existing!, created: false };
    }

    await tx
      .update(conversations)
      .set({ lastMessageAt: inserted.createdAt })
      .where(eq(conversations.id, conversation.id));

    return { message: inserted, created: true };
  });
}

// POST /messages: save first, then announce only a NEW message
// (a retry was already announced the first time).
export async function sendMessage(
  authorId: string,
  input: SendMessageRequest,
): Promise<{ message: ChatMessage; created: boolean }> {
  const { message, created } = await saveMessage(authorId, input);
  const chatMessage = toChatMessage(message);

  if (created) {
    await deliverNewMessage(chatMessage, input.toUserId);
  }

  return { message: chatMessage, created };
}

// Call after saveMessage (the transaction is committed): tells the gateways,
// so the receiver and the author's other tabs get it live.
// A failed publish is only logged: the message is saved and will show in the history.
async function deliverNewMessage(
  message: ChatMessage,
  toUserId: string,
): Promise<void> {
  const event: NewMessageEvent = { type: 'message.new', message };

  const results = await Promise.allSettled([
    publishToUser(toUserId, event),
    publishToUser(message.authorId, event),
  ]);

  for (const result of results) {
    if (result.status === 'rejected') {
      console.error('message.new publish failed:', result.reason);
    }
  }
}
