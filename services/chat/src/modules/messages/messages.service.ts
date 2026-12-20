import { and, eq } from 'drizzle-orm';
import type {
  ChatMessage,
  NewMessageEvent,
  SendMessageInput,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import { conversations, messages, type Message } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import {
  findOrCreateConversation,
  findRecipientIds,
} from '../conversations/conversations.service.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { BLOCKED_MESSAGE } from '../blocks/blocks.constants.js';
import { isBlockedEitherWay } from '../blocks/blocks.service.js';
import { ACCOUNT_DELETED, CLIENT_MSG_ID_REUSED } from './messages.constants.js';
import { isDeletedUser } from '../../utils/deletedUsers.js';
import { messageCreatedEvent } from './messages.events.js';
import { assertCanReplyTo, toChatMessageWithReply } from './replies.service.js';
import type { SaveMessageResult, SendMessageResult } from './messages.types.js';
import { logger } from '../../utils/logger.js';
import { newMessageId } from '../../utils/messageId.js';
import { addMembersToSet } from '../../utils/memberSets.js';
import { assertParticipant } from './history.service.js';
import { findMutedIds } from '../conversations/mute.service.js';
import { assertCanSend } from '../groups/group-settings.service.js';

// Saves a message to `toUserId` (a DM) or to `conversationId` (any chat
// you're in). All or nothing: a DM's conversation is created together with
// its first message, and last_message_at is set so the chat shows up in
// GET /conversations.
// A retry with the same clientMsgId returns the saved message (created: false).
export async function saveMessage(
  authorId: string,
  input: SendMessageInput,
): Promise<SaveMessageResult> {
  // their access token works until it expires: don't let it write
  if (isDeletedUser(authorId)) throw new AppError(ACCOUNT_DELETED, 403);
  return db.transaction(async (tx) => {
    let conversationId: string;
    let isGroup = false; // mentions only count in groups
    if ('toUserId' in input) {
      // either one blocked the other: nothing is saved
      await assertNotBlocked(tx, authorId, input.toUserId);
      // first DM message: the chat is created together with it
      const { conversation } = await findOrCreateConversation(
        tx,
        authorId,
        input.toUserId,
      );
      conversationId = conversation.id;
    } else {
      // an existing chat (any group, or a DM after its first message).
      // 404 if you're not in it
      await assertParticipant(input.conversationId, authorId, tx);
      conversationId = input.conversationId;
      // a DM sent by its id is blocked the same way as by toUserId.
      // Groups aren't: a block hides one person's DMs, not a whole group
      const otherUserId = await directPartner(tx, conversationId, authorId);
      if (otherUserId) await assertNotBlocked(tx, authorId, otherUserId);
      else isGroup = true;
      // a group where only admins can write: 403 for the others
      if (isGroup) await assertCanSend(tx, conversationId, authorId);
    }

    // everyone in the chat but the author: loaded once, used three times
    // (mentions, the Kafka event, the live delivery after the commit)
    const recipientIds = await findRecipientIds(tx, conversationId, authorId);
    const mentionIds = isGroup
      ? keepMembers(input.mentionIds, recipientIds)
      : null;

    // a reply: the quoted message must be text in this chat (400)
    if (input.replyToId) {
      await assertCanReplyTo(tx, conversationId, input.replyToId);
    }

    const [inserted] = await tx
      .insert(messages)
      .values({
        id: newMessageId(),
        conversationId,
        authorId,
        body: input.body,
        clientMsgId: input.clientMsgId,
        replyToId: input.replyToId ?? null,
        mentionIds,
      })
      .onConflictDoNothing({
        target: [messages.authorId, messages.clientMsgId],
      })
      .returning();

    if (!inserted) {
      const existing = await findRetry(tx, authorId, input, conversationId);
      // a retry isn't delivered again: nobody to send it to
      return { message: existing, created: false, recipientIds: [] };
    }

    await tx
      .update(conversations)
      .set({ lastMessageAt: inserted.createdAt })
      .where(eq(conversations.id, conversationId));

    // only for a new message: a retry's event was saved the first time.
    // + who muted the chat (the notification service skips them)
    // nobody else in the chat (a group everyone else left): no event, there
    // is no one to notify (and the event needs at least one recipient)
    if (recipientIds.length > 0) {
      const mutedIds = await findMutedIds(tx, conversationId, recipientIds);
      await addToOutbox(
        tx,
        messageCreatedEvent(inserted, recipientIds, mutedIds, isGroup),
      );
    }

    return { message: inserted, created: true, recipientIds };
  });
}

// The mentioned ids that are in the chat (no repeats), or null for none.
// Others are dropped quietly: they may have left while you typed
function keepMembers(
  mentionIds: string[] | undefined,
  recipientIds: string[],
): string[] | null {
  const members = new Set(recipientIds);
  const kept = [...new Set(mentionIds)].filter((id) => members.has(id));
  return kept.length ? kept : null;
}

// 403 if the other one deleted their account, or either one blocked the other
async function assertNotBlocked(tx: Tx, authorId: string, otherUserId: string) {
  if (isDeletedUser(otherUserId)) throw new AppError(ACCOUNT_DELETED, 403);
  if (await isBlockedEitherWay(tx, authorId, otherUserId)) {
    throw new AppError(BLOCKED_MESSAGE, 403);
  }
}

// A direct chat: the other person in it. A group: null
async function directPartner(
  tx: Tx,
  conversationId: string,
  myId: string,
): Promise<string | null> {
  const [row] = await tx
    .select({
      type: conversations.type,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
    })
    .from(conversations)
    .where(eq(conversations.id, conversationId));
  if (!row || row.type !== 'direct') return null;
  return row.userAId === myId ? row.userBId : row.userAId;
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
  const { message, created, recipientIds } = await saveMessage(authorId, input);
  // + the quote, if it's a reply (also for a retry: the client shows it)
  const chatMessage = await toChatMessageWithReply(db, message);

  if (created) {
    // keeps the typing set right: covers a DM made by this message, and
    // refills a set lost when Redis restarted (SADD of existing ids: no-op)
    await addMembersToSet(message.conversationId, [authorId, ...recipientIds]);
    await deliverNewMessage(chatMessage, recipientIds);
  }

  return { message: chatMessage, created };
}

// Call after saveMessage (the transaction is committed): tells the gateways,
// so the receiver and the author's other tabs get it live.
// A failed publish is only logged: the message is saved and will show
// in the history.
async function deliverNewMessage(
  message: ChatMessage,
  recipientIds: string[],
): Promise<void> {
  const event: NewMessageEvent = { type: 'message.new', message };

  // the recipients, and the author's other tabs
  const results = await Promise.allSettled(
    [message.authorId, ...recipientIds].map((userId) =>
      publishToUser(userId, event),
    ),
  );

  for (const result of results) {
    if (result.status === 'rejected') {
      logger.error(
        { err: result.reason, messageId: message.id },
        'message.new publish failed',
      );
    }
  }
}
