import {
  type AddMembersInput,
  type Conversation,
  GROUP_MEMBERS_MAX,
  type ConversationMembersAddedEvent,
  type ConversationCreatedEvent,
  type ConversationMemberLeftEvent,
} from '@chat/shared';
import { db } from '../../db/client.js';
import { assertGroupAdmin, assertCanAdd, groupView } from './groups.service.js';
import { AppError } from '@chat/shared/http';
import {
  GROUP_FULL,
  CANNOT_REMOVE_SELF,
  NOT_A_MEMBER,
} from './groups.constants.js';
import { conversationParticipants } from '../../db/schema.js';
import { sql, and, eq } from 'drizzle-orm';
import { saveLine, deliverLine } from './lines.service.js';
import {
  addMembersToSet,
  removeMemberFromSet,
} from '../../utils/memberSets.js';
import { publishToUser, publishToParticipants } from '../../utils/deliver.js';
import { logger } from '../../utils/logger.js';

// Who's in a group: the admin adds and removes people

// POST /conversations/:conversationId/members: an admin adds people (or
// any member, if the admins turned "only admins can add" off). Ids
// already in the group are skipped. They see the whole history, like the
// members who were there from the start. Returns the group as it is now.
export async function addMembers(
  myId: string,
  conversationId: string,
  input: AddMembersInput,
): Promise<{ conversation: Conversation; added: string[] }> {
  const { view, added, before, line } = await db.transaction(async (tx) => {
    const before = await assertGroupAdmin(tx, conversationId, myId, {
      forAdding: true,
    });
    const added = input.memberIds.filter((id) => !before.includes(id));
    if (before.length + added.length > GROUP_MEMBERS_MAX) {
      throw new AppError(GROUP_FULL, 400);
    }
    // only between me (who adds) and them: the other members' blocks don't
    // matter, a block hides one person's DMs, not a whole group. Their
    // "Who can add me to groups" setting is checked against me too
    await assertCanAdd(tx, myId, added);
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
