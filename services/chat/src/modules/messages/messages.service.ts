import { and, eq } from 'drizzle-orm';
import { monotonicFactory } from 'ulid';
import type {
  ChatMessage,
  NewMessageEvent,
  SendMessageInput,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import { conversations, messages, type Message } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { findOrCreateConversation } from '../conversations/conversations.service.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { BLOCKED_MESSAGE } from '../blocks/blocks.constants.js';
import { isBlockedEitherWay } from '../blocks/blocks.service.js';
import { CLIENT_MSG_ID_REUSED } from './messages.constants.js';
import { messageCreatedEvent } from './messages.events.js';
import { toChatMessage } from './messages.mapper.js';
import type { SaveMessageResult, SendMessageResult } from './messages.types.js';
import { logger } from '../../utils/logger.js';

// monotonic: ids made in the same ms still sort in the order they were made
const ulid = monotonicFactory();

// Saves a message to `toUserId`. All or nothing: the conversation is
// created together with its first message, and last_message_at is set
// so the chat shows up in GET /conversations.
// A retry with the same clientMsgId returns the saved message (created: false).
export async function saveMessage(
  authorId: string,
  input: SendMessageInput,
): Promise<SaveMessageResult> {
  return db.transaction(async (tx) => {
    // either one blocked the other: nothing is saved
    if (await isBlockedEitherWay(tx, authorId, input.toUserId)) {
      throw new AppError(BLOCKED_MESSAGE, 403);
    }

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
      const existing = await findRetry(tx, authorId, input, conversation.id);
      return { message: existing, created: false };
    }

    await tx
      .update(conversations)
      .set({ lastMessageAt: inserted.createdAt })
      .where(eq(conversations.id, conversation.id));

    // only for a new message: a retry's event was saved the first time
    await addToOutbox(tx, messageCreatedEvent(inserted, input.toUserId));

    return { message: inserted, created: true };
  });
}

// A retry: the message this author already saved with this clientMsgId.
// 409 if it was saved in another chat (a client bug).
async function findRetry(
  tx: Tx,
  authorId: string,
  input: SendMessageInput,
  conversationId: string,
): Promise<Message> {
  const [existing] = await tx
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.authorId, authorId),
        eq(messages.clientMsgId, input.clientMsgId),
      ),
    );

  if (existing!.conversationId !== conversationId) {
    throw new AppError(CLIENT_MSG_ID_REUSED, 409);
  }
  return existing!;
}

// POST /messages: save first, then announce only a NEW message
// (a retry was already announced the first time).
export async function sendMessage(
  authorId: string,
  input: SendMessageInput,
): Promise<SendMessageResult> {
  const { message, created } = await saveMessage(authorId, input);
  const chatMessage = toChatMessage(message);

  if (created) {
    await deliverNewMessage(chatMessage, input.toUserId);
  }

  return { message: chatMessage, created };
}

// Call after saveMessage (the transaction is committed): tells the gateways,
// so the receiver and the author's other tabs get it live.
// A failed publish is only logged: the message is saved and will show
// in the history.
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
      logger.error(
        { err: result.reason, messageId: message.id },
        'message.new publish failed',
      );
    }
  }
}

export async function reactionSetEvent(
  message: string,
  actorId: string,
  emoji: string,
) {}

export async function reactionRemoveEvent(
  conversationId: string,
  messageId: string,
  actorId: string,
) {}
