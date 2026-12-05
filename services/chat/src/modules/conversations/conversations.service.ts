import { and, eq } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  type Conversation,
} from '../../db/schema.js';
import { desc, sql } from 'drizzle-orm/sql';

// Postgres error 23505 = a unique rule was broken (drizzle may wrap it in .cause)
function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}

function toConversationView(
  row: Pick<Conversation, 'id' | 'userAId' | 'userBId' | 'lastMessageAt' | 'createdAt'>,
  myId: string,
) {
  return {
    id: row.id,
    otherUserId: row.userAId === myId ? row.userBId : row.userAId,
    lastMessageAt: row.lastMessageAt,
    createdAt: row.createdAt,
  };
}

async function findByPair(userAId: string, userBId: string) {
  const [conversation] = await db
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

// Finds the conversation between the two users, or creates it.
export async function createConversation(myId: string, otherId: string) {
  if (myId === otherId) {
    throw new AppError('Cannot create a conversation with yourself', 400);
  }

  // two users always become the same row
  const [userAId, userBId] = [myId, otherId].sort() as [string, string];

  const found = await findByPair(userAId, userBId);
  if (found) {
    return { conversation: found, created: false };
  }

  try {
    // all-or-nothing: a conversation never exists without its 2 participants
    const conversation = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(conversations)
        .values({ userAId, userBId })
        .returning();

      await tx.insert(conversationParticipants).values([
        { conversationId: created!.id, userId: myId },
        { conversationId: created!.id, userId: otherId },
      ]);

      return created!;
    });

    return { conversation, created: true };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const existing = await findByPair(userAId, userBId);
      if (existing) return { conversation: existing, created: false };
    }
    throw error;
  }
}

export async function listConversations(myId: string) {
  const conversationsList = await db
    .select({
      id: conversations.id,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
      createdAt: conversations.createdAt,
      lastMessageAt: conversations.lastMessageAt,
    })
    .from(conversationParticipants)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationParticipants.conversationId),
    )
    .where(eq(conversationParticipants.userId, myId))
    .orderBy(
      desc(
        sql`coalesce(${conversations.lastMessageAt}, ${conversations.createdAt})`,
      ),
    );

  return conversationsList.map((row) => toConversationView(row, myId));
}

// find the conversation between 2 ppl
export async function findConversationWith(myId: string, otherId: string) {
  const [userAId, userBId] = [myId, otherId].sort() as [string, string];

  const pair = await findByPair(userAId, userBId);
  if (!pair) {
    throw new AppError('Conversation not found', 404);
  }

  return toConversationView(pair, myId);
}
