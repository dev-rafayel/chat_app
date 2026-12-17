import { randomUUID } from 'node:crypto';
import { and, eq, isNotNull, desc, ne, gt, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx, type Tx } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messages,
  type Message,
} from '../../db/schema.js';
import type { ConversationRow } from './conversations.types.js';
import type {
  AddMembersInput,
  Conversation,
  ConversationCreatedEvent,
  ConversationMemberLeftEvent,
  ConversationMembersAddedEvent,
  ConversationReadEvent,
  CreateGroupInput,
} from '@chat/shared';
import { publishToParticipants, publishToUser } from '../../utils/deliver.js';
import {
  addMembersToSet,
  removeMemberFromSet,
} from '../../utils/memberSets.js';
import { GROUP_MEMBERS_MAX } from '@chat/shared';
import {
  CANNOT_LEAVE_DIRECT,
  CANNOT_REMOVE_SELF,
  CONVERSATION_NOT_FOUND,
  GROUP_FULL,
  NOT_A_GROUP,
  NOT_A_MEMBER,
  ONLY_GROUP_ADMIN,
} from '../messages/messages.constants.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { deliverNewMessage } from '../messages/messages.service.js';
import { toChatMessage } from '../messages/messages.mapper.js';
import { newMessageId } from '../../utils/messageId.js';
import { conversationReadEvent } from '../messages/messages.events.js';
import { logger } from '../../utils/logger.js';

function toConversationView(row: ConversationRow, myId: string): Conversation {
  const base = {
    id: row.id,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    // null in /with/:userId and POST: they don't load it.
    // id: lets the client tell whether an edited message is this one
    // (a member_added line's body is '', so the body isn't checked)
    lastMessage:
      row.lastId && row.lastAuthorId
        ? {
            id: row.lastId,
            body: row.lastBody ?? '',
            authorId: row.lastAuthorId,
            kind: row.lastKind ?? 'text',
            ...(row.lastUserIds ? { userIds: row.lastUserIds } : {}),
          }
        : null,
    // 0-10; 10 means "9+". 0 in /with/:userId and POST: they don't count it
    unreadCount: row.unreadCount ?? 0,
  };

  if (row.type === 'group') {
    // title: the conversations_shape check makes it non-null for groups
    return {
      ...base,
      type: 'group',
      title: row.title!,
      memberIds: row.memberIds ?? [],
      // every group has one (createGroup sets it, leaveGroup hands it on)
      ownerId: row.ownerId ?? '',
    };
  }

  // direct: conversations_shape makes both users non-null
  return {
    ...base,
    type: 'direct',
    otherUserId: row.userAId === myId ? row.userBId! : row.userAId!,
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
  if (created) await addMembersToSet(conversation.id, [myId, otherUserId]);
  return {
    conversation: toConversationView(conversation, myId),
    created,
  };
}

// POST /conversations/groups: makes a group with you as its owner, then
// tells every member (and your other tabs) so it shows in their chat list
export async function createGroup(
  myId: string,
  input: CreateGroupInput,
): Promise<Conversation> {
  // memberIds = the others; the creator is added below as the owner
  if (input.memberIds.includes(myId)) {
    throw new AppError('memberIds must not include yourself', 400);
  }

  // all or nothing: never a group without its members
  const created = await db.transaction(async (tx) => {
    const [group] = await tx
      .insert(conversations)
      .values({ type: 'group', title: input.title, createdBy: myId })
      .returning();

    await tx.insert(conversationParticipants).values([
      { conversationId: group!.id, userId: myId, role: 'owner' },
      ...input.memberIds.map((userId) => ({
        conversationId: group!.id,
        userId,
        role: 'member' as const,
      })),
    ]);

    return group!;
  });

  // we know the members already: no need to query them back
  const view = toConversationView(
    { ...created, memberIds: [myId, ...input.memberIds], ownerId: myId },
    myId,
  );

  // for typing (see memberSets.ts)
  await addMembersToSet(view.id, [myId, ...input.memberIds]);

  // after the commit, so a member's tab never fetches a group that isn't
  // saved yet. Never throws: a failed publish is logged, the group shows
  // on their next reload
  await publishToParticipants(view.id, {
    type: 'conversation.created',
    conversation: view,
  });

  return view;
}

export async function listConversations(myId: string) {
  // newest message of each chat: 1 row from the (conversation_id, id desc) index
  const lastMessage = db
    .select({
      id: messages.id,
      body: messages.body,
      authorId: messages.authorId,
      kind: messages.kind,
      userIds: messages.userIds,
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

  // everyone in the chat (only groups show it). Its own alias: the outer
  // query already uses conversation_participants as "my row", and without
  // one Postgres would read user_id from that row instead
  const cp = alias(conversationParticipants, 'cp');
  const members = db
    .select({
      ids: sql<string[]>`array_agg(${cp.userId})`.as('member_ids'),
      // Postgres has no max() for uuid: take the first (only) owner instead
      ownerId: sql<
        string | null
      >`(array_agg(${cp.userId}) filter (where ${cp.role} = 'owner'))[1]`.as(
        'owner_id',
      ),
    })
    .from(cp)
    .where(eq(cp.conversationId, conversations.id))
    .as('members');

  const conversationsList = await db
    .select({
      id: conversations.id,
      type: conversations.type,
      title: conversations.title,
      userAId: conversations.userAId,
      userBId: conversations.userBId,
      createdAt: conversations.createdAt,
      lastMessageAt: conversations.lastMessageAt,
      lastId: lastMessage.id,
      lastBody: lastMessage.body,
      lastAuthorId: lastMessage.authorId,
      lastKind: lastMessage.kind,
      lastUserIds: lastMessage.userIds,
      unreadCount: unread.count,
      memberIds: members.ids,
      ownerId: members.ownerId,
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
        // an empty direct chat is hidden (opening one doesn't save a chat
        // worth listing); an empty group was made on purpose, so it shows
        or(
          eq(conversations.type, 'group'),
          isNotNull(conversations.lastMessageAt),
        ),
      ),
    )
    // a new group with no messages yet sorts by when it was created
    .orderBy(
      desc(
        sql`coalesce(${conversations.lastMessageAt}, ${conversations.createdAt})`,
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
      ),
    );
  return rows.map((row) => row.userId);
}

// POST /conversations/:conversationId/leave: you're no longer in the group.
// Its messages stay (others still see what you wrote). The last one to leave
// deletes the group: nobody could ever open it again.
export async function leaveGroup(
  myId: string,
  conversationId: string,
): Promise<void> {
  const deleted = await db.transaction(async (tx) => {
    const [conversation] = await tx
      .select({ type: conversations.type })
      .from(conversations)
      .where(eq(conversations.id, conversationId));
    // a direct chat has exactly two people: there's nothing to leave
    if (conversation?.type === 'direct') {
      throw new AppError(CANNOT_LEAVE_DIRECT, 400);
    }

    const [left] = await tx
      .delete(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, myId),
        ),
      )
      .returning({ role: conversationParticipants.role });
    // 404 (not 403) when you're not in it, like everywhere else
    if (!left) throw new AppError(CONVERSATION_NOT_FOUND, 404);

    const [{ count } = { count: 0 }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, conversationId));
    if (count > 0) {
      // the admin left: the member who joined earliest takes over, so a
      // group always has someone who can manage it
      if (left.role === 'owner') await promoteOldestMember(tx, conversationId);
      return false;
    }

    // its messages, reactions and so on go with it (ON DELETE CASCADE)
    await tx.delete(conversations).where(eq(conversations.id, conversationId));
    return true;
  });

  await removeMemberFromSet(conversationId, myId);

  // after the commit. The members still in it (none if it was deleted),
  // and your own other tabs: you're not a participant anymore, so
  // publishToParticipants wouldn't reach you
  const event: ConversationMemberLeftEvent = {
    type: 'conversation.member_left',
    conversationId,
    userId: myId,
  };
  if (!deleted) await publishToParticipants(conversationId, event);
  await publishToUser(myId, event).catch((err) =>
    logger.error({ err, conversationId }, 'member_left publish failed'),
  );
}

// The member who joined earliest becomes the admin (ties: by id, so it's
// always the same one)
async function promoteOldestMember(tx: Tx, conversationId: string) {
  const [next] = await tx
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, conversationId))
    .orderBy(conversationParticipants.joinedAt, conversationParticipants.userId)
    .limit(1);
  if (!next) return;
  await tx
    .update(conversationParticipants)
    .set({ role: 'owner' })
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        eq(conversationParticipants.userId, next.userId),
      ),
    );
}

// Before changing who's in a group: it must be a group (400), you must be in
// it (404, as everywhere) and be its admin (403). Returns its member ids.
async function assertGroupAdmin(
  tx: Tx,
  conversationId: string,
  myId: string,
): Promise<string[]> {
  const rows = await tx
    .select({
      type: conversations.type,
      userId: conversationParticipants.userId,
      role: conversationParticipants.role,
    })
    .from(conversationParticipants)
    .innerJoin(
      conversations,
      eq(conversations.id, conversationParticipants.conversationId),
    )
    .where(eq(conversationParticipants.conversationId, conversationId));

  const me = rows.find((r) => r.userId === myId);
  if (!me) throw new AppError(CONVERSATION_NOT_FOUND, 404);
  if (me.type !== 'group') throw new AppError(NOT_A_GROUP, 400);
  if (me.role !== 'owner') throw new AppError(ONLY_GROUP_ADMIN, 403);
  return rows.map((r) => r.userId);
}

// A group as `myId` sees it (title, members, admin), straight from the DB
async function groupView(
  executor: DbOrTx,
  conversationId: string,
  myId: string,
): Promise<Conversation> {
  const [row] = await executor
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId));
  const people = await executor
    .select({
      userId: conversationParticipants.userId,
      role: conversationParticipants.role,
    })
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, conversationId));
  return toConversationView(
    {
      ...row!,
      memberIds: people.map((p) => p.userId),
      ownerId: people.find((p) => p.role === 'owner')?.userId ?? null,
    },
    myId,
  );
}

// POST /conversations/:conversationId/members: the admin adds people. Ids
// already in the group are skipped. They see the whole history, like the
// members who were there from the start. Returns the group as it is now.
export async function addMembers(
  myId: string,
  conversationId: string,
  input: AddMembersInput,
): Promise<{ conversation: Conversation; added: string[] }> {
  const { view, added, before, line } = await db.transaction(async (tx) => {
    const before = await assertGroupAdmin(tx, conversationId, myId);
    const added = input.memberIds.filter((id) => !before.includes(id));
    if (before.length + added.length > GROUP_MEMBERS_MAX) {
      throw new AppError(GROUP_FULL, 400);
    }
    if (added.length > 0) {
      await tx
        .insert(conversationParticipants)
        .values(
          added.map((userId) => ({
            conversationId,
            userId,
            role: 'member' as const,
          })),
        )
        .onConflictDoNothing();
    }
    // "<me> added <them>" in the chat, with the add (all or nothing)
    const line =
      added.length > 0
        ? await saveAddedLine(tx, conversationId, myId, added)
        : null;
    return {
      view: await groupView(tx, conversationId, myId),
      added,
      before,
      line,
    };
  });

  if (added.length > 0) {
    // after the commit, as in createGroup
    await addMembersToSet(conversationId, added);
    const forMembers: ConversationMembersAddedEvent = {
      type: 'conversation.members_added',
      conversationId,
      userIds: added,
    };
    // the new ones: the group appears in their list
    const forNew: ConversationCreatedEvent = {
      type: 'conversation.created',
      conversation: view,
    };
    await Promise.allSettled([
      ...before.map((id) => publishToUser(id, forMembers)),
      ...added.map((id) => publishToUser(id, forNew)),
    ]);
    // the line, to everyone in it now (me and my other tabs included);
    // after conversation.created, so the new ones already have the chat
    if (line) {
      const others = [...before, ...added].filter((id) => id !== myId);
      await deliverNewMessage(toChatMessage(line), others);
    }
  }

  return { conversation: view, added };
}

// Saves the "<authorId> added <userIds>" line and makes it the chat's
// newest message. No outbox event: it notifies nobody
async function saveAddedLine(
  tx: Tx,
  conversationId: string,
  authorId: string,
  userIds: string[],
): Promise<Message> {
  const [line] = await tx
    .insert(messages)
    .values({
      id: newMessageId(),
      conversationId,
      authorId,
      kind: 'member_added',
      userIds,
      body: '',
      clientMsgId: randomUUID(), // only the author's retries use it
    })
    .returning();
  await tx
    .update(conversations)
    .set({ lastMessageAt: line!.createdAt })
    .where(eq(conversations.id, conversationId));
  return line!;
}

// DELETE /conversations/:conversationId/members/:userId: the admin removes
// someone. To remove yourself, leave instead (400). For everyone it looks
// like they left: conversation.member_left, to the rest and to them.
export async function removeMember(
  myId: string,
  conversationId: string,
  userId: string,
): Promise<void> {
  if (userId === myId) throw new AppError(CANNOT_REMOVE_SELF, 400);

  await db.transaction(async (tx) => {
    await assertGroupAdmin(tx, conversationId, myId);
    const [removed] = await tx
      .delete(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, userId),
        ),
      )
      .returning({ userId: conversationParticipants.userId });
    if (!removed) throw new AppError(NOT_A_MEMBER, 404);
  });

  await removeMemberFromSet(conversationId, userId);

  const event: ConversationMemberLeftEvent = {
    type: 'conversation.member_left',
    conversationId,
    userId,
  };
  await publishToParticipants(conversationId, event);
  // they're not a participant anymore: publishToParticipants misses them
  await publishToUser(userId, event).catch((err) =>
    logger.error({ err, conversationId }, 'member_left publish failed'),
  );
}
