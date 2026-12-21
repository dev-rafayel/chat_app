import type {
  CreateGroupInput,
  Conversation,
  ConversationMemberLeftEvent,
  RenameGroupInput,
  ConversationRenamedEvent,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx, type DbOrTx } from '../../db/client.js';
import { conversations, conversationParticipants } from '../../db/schema.js';
import { saveLine, deliverLine } from './lines.service.js';
import { toConversationView } from '../conversations/conversations.mapper.js';
import {
  addMembersToSet,
  removeMemberFromSet,
} from '../../utils/memberSets.js';
import { publishToParticipants, publishToUser } from '../../utils/deliver.js';
import { eq, and, ne } from 'drizzle-orm';
import {
  CANNOT_LEAVE_DIRECT,
  CANNOT_ADD_BLOCKED,
  NOT_A_GROUP,
  ONLY_GROUP_ADMIN,
} from './groups.constants.js';
import { CONVERSATION_NOT_FOUND } from '../messages/messages.constants.js';
import { logger } from '../../utils/logger.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { conversationDeletedEvent } from '../messages/messages.events.js';
import { isMember } from '../conversations/membership.js';
import { blockedAmong } from '../blocks/blocks.service.js';
import { refuseGroupAdd } from '../privacy/privacy.service.js';
import { isDeletedUser } from '../../utils/deletedUsers.js';

// Groups: create, rename, leave, and the checks the other group services use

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
    // a block either way keeps someone out of your group, like out of your
    // DMs; so does their "Who can add me to groups" setting
    await assertCanAdd(tx, myId, input.memberIds);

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
// 403 if I may not put any of them in a group: a block either way, a
// deleted account, or their Privacy setting ("Who can add me to groups")
// says no. The message doesn't say who, or why: that would reveal who
// blocked me, or someone's settings
export async function assertCanAdd(tx: Tx, myId: string, userIds: string[]) {
  if (
    userIds.some(isDeletedUser) ||
    (await blockedAmong(tx, myId, userIds)).length > 0 ||
    (await refuseGroupAdd(tx, myId, userIds)).length > 0
  ) {
    throw new AppError(CANNOT_ADD_BLOCKED, 403);
  }
}
// Before changing who's in a group: it must be a group (400), you must be in
// it (404, as everywhere) and be one of its admins (403). Returns its member ids.
// forAdding: adding people, which any member may do when the admins turned
// "only admins can add" off
export async function assertGroupAdmin(
  tx: Tx,
  conversationId: string,
  myId: string,
  { forAdding = false } = {},
): Promise<string[]> {
  const rows = await tx
    .select({
      type: conversations.type,
      onlyAdminsAdd: conversations.onlyAdminsAdd,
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
  const allowed = me.role === 'owner' || (forAdding && !me.onlyAdminsAdd);
  if (!allowed) throw new AppError(ONLY_GROUP_ADMIN, 403);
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
