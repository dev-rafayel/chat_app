import { and, eq, isNotNull, desc, ne, gt, sql } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx, type Tx } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
} from '../../db/schema.js';
import type { ConversationRow } from './conversations.types.js';
import type { ConversationReadEvent } from '@chat/shared';
import { publishToUser } from '../../utils/deliver.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { conversationReadEvent } from '../messages/messages.events.js';

function toConversationView(row: ConversationRow, myId: string) {
  return {
    id: row.id,
    otherUserId: row.userAId === myId ? row.userBId : row.userAId,
    lastMessageAt: row.lastMessageAt,
    createdAt: row.createdAt,
    // null in /with/:userId and POST: they don't load it.
    // id: lets the client tell whether an edited message is this one
    lastMessage:
      row.lastId && row.lastBody && row.lastAuthorId
        ? { id: row.lastId, body: row.lastBody, authorId: row.lastAuthorId }
        : null,
    // 0-10; 10 means "9+". 0 in /with/:userId and POST: they don't count it
    unreadCount: row.unreadCount ?? 0,
  };
}

async function findByPair(executor: DbOrTx, userAId: string, userBId: string) {
  const [conversation] = await executor
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.userAId, userAId),
        eq(conversations.userBId, userBId),
      ),
    );
  return conversation;
}

// finds the conversation between the two users or creates it
export async function findOrCreateConversation(
  tx: Tx,
  myId: string,
  otherUserId: string,
) {
  if (myId === otherUserId) {
    throw new AppError('Cannot create a conversation with yourself', 400);
  }

  // smaller id first, so both users always map to the same row
  const [userAId, userBId] = [myId, otherUserId].sort() as [string, string];

  const [created] = await tx
    .insert(conversations)
    .values({ userAId, userBId })
    .onConflictDoNothing()
    .returning();

  if (created) {
    await tx
      .insert(conversationParticipants)
      .values([
        { conversationId: created.id, userId: myId },
        { conversationId: created.id, userId: otherUserId },
      ])
      .onConflictDoNothing();

    return { conversation: created, created: true };
  }

  const existing = await findByPair(tx, userAId, userBId);
  return { conversation: existing!, created: false };
}

// POST /conversations: the same logic in its own transaction
export async function createConversation(myId: string, otherUserId: string) {
  const { conversation, created } = await db.transaction((tx) =>
    findOrCreateConversation(tx, myId, otherUserId),
  );
  return {
    conversation: toConversationView(conversation, myId),
    created,
  };
}

export async function listConversations(myId: string) {
  // newest message of each chat: 1 row from the (conversation_id, id desc) index
  const lastMessage = db
    .select({
      id: messages.id,
      body: messages.body,
      authorId: messages.authorId,
    })
    .from(messages)
    .where(eq(messages.conversationId, conversations.id))
    .orderBy(desc(messages.id))
    .limit(1)
    .as('last_message');

  const unreadRows = db
    .select({ one: sql`1` })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversations.id),
        ne(messages.authorId, myId),
        gt(
          messages.id,
          sql`coalesce(${conversationParticipants.lastReadMessageId}, '')`,
        ),
      ),
    )
    .limit(10) // the LIMIT must be INSIDE: count(*) runs on these rows
    .as('unread_rows');

  const unread = db
    .select({ count: sql<number>`count(*)::int`.as('unread_count') })
    .from(unreadRows)
    .as('unread');

  const conversationsList = await db
    .select({
      id: conversations.id,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
      createdAt: conversations.createdAt,
      lastMessageAt: conversations.lastMessageAt,
      lastId: lastMessage.id,
      lastBody: lastMessage.body,
      lastAuthorId: lastMessage.authorId,
      unreadCount: unread.count,
    })
    .from(conversationParticipants)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationParticipants.conversationId),
    )
    .leftJoinLateral(lastMessage, sql`true`)
    .leftJoinLateral(unread, sql`true`)
    .where(
      and(
        eq(conversationParticipants.userId, myId),
        isNotNull(conversations.lastMessageAt),
      ),
    )
    .orderBy(desc(conversations.lastMessageAt));

  return conversationsList.map((row) => toConversationView(row, myId));
}

// find the conversation between 2 ppl
export async function findConversationWith(myId: string, otherUserId: string) {
  const [userAId, userBId] = [myId, otherUserId].sort() as [string, string];

  const pair = await findByPair(db, userAId, userBId);
  if (!pair) {
    throw new AppError('Conversation not found', 404);
  }

  return toConversationView(pair, myId);
}

export async function markRead(
  userId: string,
  conversationId: string,
  messageId: string,
) {
  // one transaction: the read and its Kafka event are saved together, or neither
  const row = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(conversationParticipants)
      .set({
        lastReadMessageId: sql`GREATEST(coalesce(${conversationParticipants.lastReadMessageId}, ''), ${messageId})`,
      })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, userId),
        ),
      )
      .returning({
        conversationId: conversationParticipants.conversationId,
        lastReadMessageId: conversationParticipants.lastReadMessageId,
      });

    if (!row) {
      throw new AppError('Conversation not found', 404);
    }

    // notification clears this chat's notifications for this user
    await addToOutbox(
      tx,
      conversationReadEvent(userId, conversationId, row.lastReadMessageId!),
    );
    return row;
  });

  const event: ConversationReadEvent = {
    type: 'conversation.read',
    conversationId: conversationId,
    messageId: row.lastReadMessageId!,
  };

  await publishToUser(userId, event);
}
