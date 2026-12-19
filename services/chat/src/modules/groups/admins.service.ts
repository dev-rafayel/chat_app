import type {
  MakeAdminInput,
  Conversation,
  ConversationAdminChangedEvent,
  ConversationAdminDismissedEvent,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import {
  ALREADY_ADMIN,
  NOT_A_MEMBER,
  CANNOT_DISMISS_SELF,
} from './groups.constants.js';
import { db } from '../../db/client.js';
import { assertGroupAdmin, groupView } from './groups.service.js';
import { conversationParticipants } from '../../db/schema.js';
import { and, eq } from 'drizzle-orm';
import { saveLine, deliverLine } from './lines.service.js';
import { publishToUser } from '../../utils/deliver.js';

// Group admins: an admin makes another member an admin, or takes it away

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
