import { and, desc, eq, gt, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx, type Tx } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
} from '../../db/schema.js';
import type { ConversationReadEvent } from '@chat/shared';
import { publishToUser } from '../../utils/deliver.js';
import { addMembersToSet } from '../../utils/memberSets.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { conversationReadEvent } from '../messages/messages.events.js';
import { notHiddenFor } from '../messages/hide.service.js';
import { isMember } from './membership.js';
import { toConversationView } from './conversations.mapper.js';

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
  if (created) await addMembersToSet(conversation.id, [myId, otherUserId]);
  return {
    conversation: toConversationView(conversation, myId),
    created,
  };
}

export async function listConversations(myId: string) {
  // removed from a group: nothing after the "removed" line counts for you;
  // deleted the chat: nothing up to where you deleted it; "Delete for me":
  // not those messages (preview = the newest one you still see)
  // (my row is the outer query's conversation_participants)
  const visibleToMe = sql`(${conversationParticipants.removedLineId} is null or ${messages.id} <= ${conversationParticipants.removedLineId}) and (${conversationParticipants.clearedUpTo} is null or ${messages.id} > ${conversationParticipants.clearedUpTo}) and ${notHiddenFor(myId)}`;

  // newest message of each chat: 1 row from the (conversation_id, id desc) index
  const lastMessage = db
    .select({
      id: messages.id,
      body: messages.body,
      authorId: messages.authorId,
      kind: messages.kind,
      userIds: messages.userIds,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(and(eq(messages.conversationId, conversations.id), visibleToMe))
    .orderBy(desc(messages.id))
    .limit(1)
    .as('last_message');

  const unreadRows = db
    .select({ one: sql`1` })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversations.id),
        visibleToMe,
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

  // everyone in the chat (only groups show it). Its own alias: the outer
  // query already uses conversation_participants as "my row", and without
  // one Postgres would read user_id from that row instead
  const cp = alias(conversationParticipants, 'cp');
  const members = db
    .select({
      ids: sql<string[]>`array_agg(${cp.userId})`.as('member_ids'),
      adminIds: sql<
        string[] | null
      >`array_agg(${cp.userId}) filter (where ${cp.role} = 'owner')`.as(
        'admin_ids',
      ),
    })
    .from(cp)
    .where(
      and(eq(cp.conversationId, conversations.id), isNull(cp.removedLineId)),
    )
    .as('members');

  const conversationsList = await db
    .select({
      id: conversations.id,
      type: conversations.type,
      title: conversations.title,
      avatarUrl: conversations.avatarUrl,
      onlyAdminsSend: conversations.onlyAdminsSend,
      onlyAdminsAdd: conversations.onlyAdminsAdd,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
      createdAt: conversations.createdAt,
      // the time of the newest message YOU see (not one you hid, nor group
      // talk after you were removed); the chat's own time if none
      lastMessageAt:
        sql`coalesce(${lastMessage.createdAt}, ${conversations.lastMessageAt})`.mapWith(
          conversations.lastMessageAt,
        ),
      lastId: lastMessage.id,
      lastBody: lastMessage.body,
      lastAuthorId: lastMessage.authorId,
      lastKind: lastMessage.kind,
      lastUserIds: lastMessage.userIds,
      unreadCount: unread.count,
      memberIds: members.ids,
      adminIds: members.adminIds,
      removedLineId: conversationParticipants.removedLineId,
      muted: conversationParticipants.muted,
      pinnedAt: conversationParticipants.pinnedAt,
    })
    .from(conversationParticipants)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationParticipants.conversationId),
    )
    .leftJoinLateral(lastMessage, sql`true`)
    .leftJoinLateral(unread, sql`true`)
    .leftJoinLateral(members, sql`true`)
    .where(
      and(
        eq(conversationParticipants.userId, myId),
        // a direct chat with nothing for you to see is hidden: empty
        // (opening one doesn't save a chat worth listing), or deleted with
        // nothing new since. An empty group was made on purpose: it shows
        or(eq(conversations.type, 'group'), isNotNull(lastMessage.id)),
      ),
    )
    // pinned chats first (the newest pin on top), then the rest by that
    // same time; a new group with no messages yet by when it was created
    .orderBy(
      sql`${conversationParticipants.pinnedAt} desc nulls last`,
      desc(
        sql`coalesce(${lastMessage.createdAt}, ${conversations.lastMessageAt}, ${conversations.createdAt})`,
      ),
    );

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

// everyone in the chat except the author: who gets message.new + a notification
export async function findRecipientIds(
  executor: DbOrTx,
  conversationId: string,
  authorId: string,
): Promise<string[]> {
  const rows = await executor
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        ne(conversationParticipants.userId, authorId),
        isMember,
      ),
    );
  return rows.map((row) => row.userId);
}
