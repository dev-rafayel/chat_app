import { and, eq, isNotNull, desc, sql } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx, type Tx } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
  type Conversation,
} from '../../db/schema.js';

type ConversationRow = Pick<
  Conversation,
  'id' | 'userAId' | 'userBId' | 'lastMessageAt' | 'createdAt'
> & {
  // only the list query fills these
  lastBody?: string | null;
  lastAuthorId?: string | null;
};

function toConversationView(row: ConversationRow, myId: string) {
  return {
    id: row.id,
    otherUserId: row.userAId === myId ? row.userBId : row.userAId,
    lastMessageAt: row.lastMessageAt,
    createdAt: row.createdAt,
    // null in /with/:userId and POST: they don't load it
    lastMessage:
      row.lastBody && row.lastAuthorId
        ? { body: row.lastBody, authorId: row.lastAuthorId }
        : null,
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
    .select({ body: messages.body, authorId: messages.authorId })
    .from(messages)
    .where(eq(messages.conversationId, conversations.id))
    .orderBy(desc(messages.id))
    .limit(1)
    .as('last_message');

  const conversationsList = await db
    .select({
      id: conversations.id,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
      createdAt: conversations.createdAt,
      lastMessageAt: conversations.lastMessageAt,
      lastBody: lastMessage.body,
      lastAuthorId: lastMessage.authorId,
    })
    .from(conversationParticipants)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationParticipants.conversationId),
    )
    .leftJoinLateral(lastMessage, sql`true`)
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
