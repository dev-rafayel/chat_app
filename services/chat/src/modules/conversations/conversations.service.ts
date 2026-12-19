import { randomUUID } from 'node:crypto';
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';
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
  ConversationRenamedEvent,
  ConversationAdminChangedEvent,
  ConversationAdminDismissedEvent,
  MakeAdminInput,
  ConversationReadEvent,
  CreateGroupInput,
  MessageKind,
  NewMessageEvent,
  RenameGroupInput,
} from '@chat/shared';
import { publishToParticipants, publishToUser } from '../../utils/deliver.js';
import {
  addMembersToSet,
  removeMemberFromSet,
} from '../../utils/memberSets.js';
import { GROUP_MEMBERS_MAX } from '@chat/shared';
import {
  ALREADY_ADMIN,
  CANNOT_DISMISS_SELF,
  CANNOT_ADD_BLOCKED,
  CANNOT_LEAVE_DIRECT,
  CANNOT_REMOVE_SELF,
  CONVERSATION_NOT_FOUND,
  GROUP_FULL,
  NOT_A_GROUP,
  NOT_A_MEMBER,
  ONLY_GROUP_ADMIN,
} from '../messages/messages.constants.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { toChatMessage } from '../messages/messages.mapper.js';
import { newMessageId } from '../../utils/messageId.js';
import {
  conversationDeletedEvent,
  conversationReadEvent,
} from '../messages/messages.events.js';
import { logger } from '../../utils/logger.js';
import { isMember } from './membership.js';
import { blockedAmong } from '../blocks/blocks.service.js';
import { hideIfDeleted, isDeletedUser } from '../../utils/deletedUsers.js';

function toConversationView(row: ConversationRow, myId: string): Conversation {
  const base = {
    id: row.id,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    // null in /with/:userId and POST: they don't load it.
    // id: lets the client tell whether an edited message is this one
    // (a member_added line's body is '', so the body isn't checked)
    // a deleted author's text: '' + unavailable
    lastMessage:
      row.lastId && row.lastAuthorId
        ? hideIfDeleted(
            {
              id: row.lastId,
              body: row.lastBody ?? '',
              authorId: row.lastAuthorId,
              kind: row.lastKind ?? 'text',
              ...(row.lastUserIds ? { userIds: row.lastUserIds } : {}),
            },
            row.lastKind ?? 'text',
          )
        : null,
    // 0-10; 10 means "9+". 0 in /with/:userId and POST: they don't count it
    unreadCount: row.unreadCount ?? 0,
    muted: row.muted ?? false,
  };

  if (row.type === 'group') {
    // removed by the admin: read-only, and who's in it now is none of
    // their business anymore
    const removed = !!row.removedLineId;
    // title: the conversations_shape check makes it non-null for groups
    return {
      ...base,
      type: 'group',
      title: row.title!,
      avatarUrl: row.avatarUrl ?? null,
      memberIds: removed ? [] : (row.memberIds ?? []),
      // never empty for a member (createGroup sets one, leaveGroup makes
      // sure one stays)
      adminIds: removed ? [] : (row.adminIds ?? []),
      removed,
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

  // all or nothing: never a group without its members (or its first line)
  const { created, line } = await db.transaction(async (tx) => {
    // a block either way keeps someone out of your group, like out of your DMs
    await assertNoneBlocked(tx, myId, input.memberIds);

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

    // "<me> created the group "<title>"": its first line (the title as it
    // was then; later names come with "renamed" lines)
    const line = await saveLine(tx, group!.id, myId, 'group_created', {
      body: input.title,
    });
    return { created: group!, line };
  });

  // we know the members and the line already: no need to query them back
  const view = toConversationView(
    {
      ...created,
      lastMessageAt: line.createdAt,
      memberIds: [myId, ...input.memberIds],
      adminIds: [myId],
      lastId: line.id,
      lastBody: line.body,
      lastAuthorId: line.authorId,
      lastKind: line.kind,
      lastUserIds: line.userIds,
    },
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
  // removed from a group: nothing after the "removed" line counts for you
  // (my row is the outer query's conversation_participants)
  const visibleToMe = sql`(${conversationParticipants.removedLineId} is null or ${messages.id} <= ${conversationParticipants.removedLineId})`;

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
      adminIds: members.adminIds,
      removedLineId: conversationParticipants.removedLineId,
      muted: conversationParticipants.muted,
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
        isMember,
      ),
    );
  return rows.map((row) => row.userId);
}

// POST /conversations/:conversationId/leave: you're no longer in the group,
// and it's gone from your list. Its messages stay (others still see what you
// wrote). Someone already removed by an admin only deletes their read-only
// copy ("Delete chat"). The group itself is deleted when nobody has it in
// their list anymore: no members, and no removed people keeping a copy.
export async function leaveGroup(
  myId: string,
  conversationId: string,
): Promise<void> {
  const result = await db.transaction(async (tx) => {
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
      .returning({
        role: conversationParticipants.role,
        removedLineId: conversationParticipants.removedLineId,
      });
    // 404 (not 403) when you're not in it, like everywhere else
    if (!left) throw new AppError(CONVERSATION_NOT_FOUND, 404);
    // already removed by the admin: this only deletes the group from your
    // list ("Delete chat"). The members aren't told: nothing changed for
    // them. If you were the last one keeping it, it goes
    if (left.removedLineId) {
      await deleteIfUnused(tx, conversationId);
      return 'cleared' as const;
    }

    const rest = await memberIdsOf(tx, conversationId);
    if (rest.length > 0) {
      // the last admin left: the member who joined earliest becomes one, so
      // a group always has someone who can manage it
      if (left.role === 'owner' && !(await hasAdmin(tx, conversationId))) {
        await promoteOldestMember(tx, conversationId);
      }
      const line = await saveLine(tx, conversationId, myId, 'member_left');
      return { line, rest };
    }

    // no members left. People removed earlier may still keep their
    // read-only copy: then it stays for them (nobody can write in it)
    return (await deleteIfUnused(tx, conversationId))
      ? null
      : ('emptied' as const);
  });
  // no members left to tell (deleted, or only removed people keep it)
  const deleted = result === null || result === 'emptied';

  // your other tabs drop it from the list too
  const forMe: ConversationMemberLeftEvent = {
    type: 'conversation.member_left',
    conversationId,
    userId: myId,
    removed: false,
  };
  if (result === 'cleared') {
    await publishToUser(myId, forMe).catch((err) =>
      logger.error({ err, conversationId }, 'member_left publish failed'),
    );
    return;
  }

  await removeMemberFromSet(conversationId, myId);

  // after the commit. The members still in it (none if it was deleted),
  // and your own other tabs: you're not a participant anymore, so
  // publishToParticipants wouldn't reach you
  if (!deleted) await publishToParticipants(conversationId, forMe);
  await publishToUser(myId, forMe).catch((err) =>
    logger.error({ err, conversationId }, 'member_left publish failed'),
  );
  // "<me> left", to the ones still in it
  if (result && result !== 'emptied') {
    await deliverLine(result.line, result.rest);
  }
}

// Deletes the group if nobody has it in their list anymore (no rows left:
// no members, no removed people keeping a copy). Its messages, reactions and
// so on go with it (ON DELETE CASCADE); the outbox event tells the other
// services (notifications), in the same transaction. true = deleted
async function deleteIfUnused(
  tx: Tx,
  conversationId: string,
): Promise<boolean> {
  const [anyone] = await tx
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, conversationId))
    .limit(1);
  if (anyone) return false;
  await tx.delete(conversations).where(eq(conversations.id, conversationId));
  await addToOutbox(tx, conversationDeletedEvent(conversationId));
  return true;
}

// does the group still have an admin (among its members)?
async function hasAdmin(tx: Tx, conversationId: string): Promise<boolean> {
  const [row] = await tx
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        eq(conversationParticipants.role, 'owner'),
        isMember,
      ),
    )
    .limit(1);
  return !!row;
}

// The member who joined earliest becomes the admin (ties: by id, so it's
// always the same one)
async function promoteOldestMember(tx: Tx, conversationId: string) {
  const [next] = await tx
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        isMember,
      ),
    )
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

// 403 if I blocked any of them or any of them blocked me. The message
// doesn't say who, or which way: that would reveal who blocked me
// A deleted account can't be added either (same message).
async function assertNoneBlocked(tx: Tx, myId: string, userIds: string[]) {
  if (
    userIds.some(isDeletedUser) ||
    (await blockedAmong(tx, myId, userIds)).length > 0
  ) {
    throw new AppError(CANNOT_ADD_BLOCKED, 403);
  }
}

// Before changing who's in a group: it must be a group (400), you must be in
// it (404, as everywhere) and be one of its admins (403). Returns its member ids.
export async function assertGroupAdmin(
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
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        isMember,
      ),
    );

  const me = rows.find((r) => r.userId === myId);
  if (!me) throw new AppError(CONVERSATION_NOT_FOUND, 404);
  if (me.type !== 'group') throw new AppError(NOT_A_GROUP, 400);
  if (me.role !== 'owner') throw new AppError(ONLY_GROUP_ADMIN, 403);
  return rows.map((r) => r.userId);
}

// A group as `myId` sees it (title, members, admin), straight from the DB
export async function groupView(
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
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        isMember,
      ),
    );
  return toConversationView(
    {
      ...row!,
      memberIds: people.map((p) => p.userId),
      adminIds: people.filter((p) => p.role === 'owner').map((p) => p.userId),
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
    // only between me (who adds) and them: the other members' blocks don't
    // matter, a block hides one person's DMs, not a whole group
    await assertNoneBlocked(tx, myId, added);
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
        // removed earlier: their row is still there. A member again (full
        // history, like anyone added), joining now
        .onConflictDoUpdate({
          target: [
            conversationParticipants.conversationId,
            conversationParticipants.userId,
          ],
          set: { removedLineId: null, role: 'member', joinedAt: sql`now()` },
        });
    }
    // "<me> added <them>" in the chat, with the add (all or nothing)
    const line =
      added.length > 0
        ? await saveLine(tx, conversationId, myId, 'member_added', {
            userIds: added,
          })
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
    if (line) await deliverLine(line, [...before, ...added]);
  }

  return { conversation: view, added };
}

// Saves a group line (see MessageKind: "X added Y", "X left", ...) and
// makes it the chat's newest message. No outbox event: it notifies nobody
export async function saveLine(
  tx: Tx,
  conversationId: string,
  authorId: string,
  kind: Exclude<MessageKind, 'text'>,
  {
    userIds,
    body = '',
    replyToId,
  }: { userIds?: string[]; body?: string; replyToId?: string } = {},
): Promise<Message> {
  const [line] = await tx
    .insert(messages)
    .values({
      id: newMessageId(),
      conversationId,
      authorId,
      kind,
      userIds: userIds ?? null,
      body,
      replyToId: replyToId ?? null, // message_pinned: the pinned message
      clientMsgId: randomUUID(), // only the author's retries use it
    })
    .returning();
  await tx
    .update(conversations)
    .set({ lastMessageAt: line!.createdAt })
    .where(eq(conversations.id, conversationId));
  return line!;
}

// After the commit: a saved line to these people, live (message.new), like
// a message. A failed publish is only logged: the line is in the history
export async function deliverLine(
  line: Message,
  userIds: string[],
): Promise<void> {
  const event: NewMessageEvent = {
    type: 'message.new',
    message: toChatMessage(line),
  };
  const results = await Promise.allSettled(
    userIds.map((id) => publishToUser(id, event)),
  );
  if (results.some((r) => r.status === 'rejected')) {
    logger.error(
      { conversationId: line.conversationId, messageId: line.id },
      'group line publish failed',
    );
  }
}

// everyone in the chat now
async function memberIdsOf(
  executor: DbOrTx,
  conversationId: string,
): Promise<string[]> {
  const rows = await executor
    .select({ userId: conversationParticipants.userId })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        isMember,
      ),
    );
  return rows.map((r) => r.userId);
}

// PATCH /conversations/:conversationId: the admin gives the group a new
// title. The same title again changes nothing (no line). Returns the group
export async function renameGroup(
  myId: string,
  conversationId: string,
  { title }: RenameGroupInput,
): Promise<Conversation> {
  const { view, line, members } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    const [changed] = await tx
      .update(conversations)
      .set({ title })
      .where(
        and(
          eq(conversations.id, conversationId),
          ne(conversations.title, title),
        ),
      )
      .returning({ id: conversations.id });
    const line = changed
      ? await saveLine(tx, conversationId, myId, 'title_changed', {
          body: title,
        })
      : null;
    return { view: await groupView(tx, conversationId, myId), line, members };
  });

  if (line) {
    const event: ConversationRenamedEvent = {
      type: 'conversation.renamed',
      conversationId,
      title,
    };
    await Promise.allSettled(members.map((id) => publishToUser(id, event)));
    await deliverLine(line, members);
  }
  return view;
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

  const { line, rest } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    if (!members.includes(userId)) throw new AppError(NOT_A_MEMBER, 404);
    // the line first: its id is where their history ends, so they see it
    const line = await saveLine(tx, conversationId, myId, 'member_removed', {
      userIds: [userId],
    });
    // their row stays (the group stays in their list, read-only); an admin
    // removed is no admin anymore. You're an admin, so one is left
    await tx
      .update(conversationParticipants)
      .set({ removedLineId: line.id, role: 'member' })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, userId),
        ),
      );
    return { line, rest: members.filter((id) => id !== userId) };
  });

  await removeMemberFromSet(conversationId, userId);

  // to the rest (it looks like they left), and to them: they're not a
  // member anymore, so publishToParticipants misses them
  const event: ConversationMemberLeftEvent = {
    type: 'conversation.member_left',
    conversationId,
    userId,
    removed: true,
  };
  await publishToParticipants(conversationId, event);
  await publishToUser(userId, event).catch((err) =>
    logger.error({ err, conversationId }, 'member_left publish failed'),
  );
  // "<me> removed <them>": to everyone, them included (it's the last line
  // they see)
  await deliverLine(line, [...rest, userId]);
}

// POST /conversations/:conversationId/admin: an admin makes another member
// an admin too (and stays one). 400 for yourself, 404 if they're not a
// member; already an admin: nothing changes. Returns the group
export async function makeAdmin(
  myId: string,
  conversationId: string,
  { userId }: MakeAdminInput,
): Promise<Conversation> {
  if (userId === myId) throw new AppError(ALREADY_ADMIN, 400);

  const { view, line, members } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    if (!members.includes(userId)) throw new AppError(NOT_A_MEMBER, 404);

    // they become an admin too; you stay one. Already one: nothing changes
    const [promoted] = await tx
      .update(conversationParticipants)
      .set({ role: 'owner' })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, userId),
          eq(conversationParticipants.role, 'member'),
        ),
      )
      .returning({ userId: conversationParticipants.userId });
    const line = promoted
      ? await saveLine(tx, conversationId, myId, 'admin_changed', {
          userIds: [userId],
        })
      : null;
    return { view: await groupView(tx, conversationId, myId), line, members };
  });
  if (!line) return view; // was an admin already: no line, nobody told

  const event: ConversationAdminChangedEvent = {
    type: 'conversation.admin_changed',
    conversationId,
    userId,
  };
  await Promise.allSettled(members.map((id) => publishToUser(id, event)));
  await deliverLine(line, members);
  return view;
}

// DELETE /conversations/:conversationId/admin/:userId: an admin takes the
// role away from another admin, who stays a member. Not yourself (400): you
// are an admin, so the group always keeps one. 404 if they're not a member;
// not an admin: nothing changes. Returns the group
export async function dismissAdmin(
  myId: string,
  conversationId: string,
  userId: string,
): Promise<Conversation> {
  if (userId === myId) throw new AppError(CANNOT_DISMISS_SELF, 400);

  const { view, line, members } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    if (!members.includes(userId)) throw new AppError(NOT_A_MEMBER, 404);

    const [dismissed] = await tx
      .update(conversationParticipants)
      .set({ role: 'member' })
      .where(
        and(
          eq(conversationParticipants.conversationId, conversationId),
          eq(conversationParticipants.userId, userId),
          eq(conversationParticipants.role, 'owner'),
        ),
      )
      .returning({ userId: conversationParticipants.userId });
    const line = dismissed
      ? await saveLine(tx, conversationId, myId, 'admin_dismissed', {
          userIds: [userId],
        })
      : null;
    return { view: await groupView(tx, conversationId, myId), line, members };
  });
  if (!line) return view; // wasn't an admin: no line, nobody told

  const event: ConversationAdminDismissedEvent = {
    type: 'conversation.admin_dismissed',
    conversationId,
    userId,
  };
  await Promise.allSettled(members.map((id) => publishToUser(id, event)));
  await deliverLine(line, members);
  return view;
}
