import { and, eq } from 'drizzle-orm';
import type {
  Conversation,
  ConversationSettingsChangedEvent,
  GroupSettingsInput,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import { conversationParticipants, conversations } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { assertGroupAdmin, groupView } from './groups.service.js';
import { ONLY_ADMINS_SEND } from './groups.constants.js';

// PATCH /conversations/:conversationId/settings: an admin turns the group's
// switches on or off (only admins can send / add). Every member is told
// live. Returns the group
export async function updateGroupSettings(
  myId: string,
  conversationId: string,
  input: GroupSettingsInput,
): Promise<Conversation> {
  const { view, members } = await db.transaction(async (tx) => {
    const members = await assertGroupAdmin(tx, conversationId, myId);
    await tx
      .update(conversations)
      .set(input)
      .where(eq(conversations.id, conversationId));
    return { view: await groupView(tx, conversationId, myId), members };
  });
  if (view.type !== 'group') return view; // assertGroupAdmin made sure it is

  // after the commit: both values as they are now
  const event: ConversationSettingsChangedEvent = {
    type: 'conversation.settings_changed',
    conversationId,
    onlyAdminsSend: view.onlyAdminsSend,
    onlyAdminsAdd: view.onlyAdminsAdd,
  };
  await Promise.allSettled(members.map((id) => publishToUser(id, event)));
  return view;
}

// Before a message is saved in a group: 403 when only admins can write in
// it and the author isn't one (the caller already checked they're in it)
export async function assertCanSend(
  tx: Tx,
  conversationId: string,
  authorId: string,
): Promise<void> {
  const [row] = await tx
    .select({
      onlyAdminsSend: conversations.onlyAdminsSend,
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
        eq(conversationParticipants.userId, authorId),
      ),
    );
  if (row?.onlyAdminsSend && row.role !== 'owner') {
    throw new AppError(ONLY_ADMINS_SEND, 403);
  }
}
