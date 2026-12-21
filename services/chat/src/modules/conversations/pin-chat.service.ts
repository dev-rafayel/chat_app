import { and, eq } from 'drizzle-orm';
import type { ConversationPinnedEvent, PinChatInput } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { conversationParticipants } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { CONVERSATION_NOT_FOUND } from '../messages/messages.constants.js';

// PUT /conversations/:conversationId/pinned: keep this chat at the top of
// your list (or stop). Only you see it; your other tabs are told live.
// Pinning again moves it above your other pins (a new pinned time).
// 404 if it isn't in your list. A group you were removed from can be
// pinned too: it's still in your list
export async function setPinned(
  myId: string,
  conversationId: string,
  { pinned }: PinChatInput,
): Promise<void> {
  const [row] = await db
    .update(conversationParticipants)
    .set({ pinnedAt: pinned ? new Date() : null })
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        eq(conversationParticipants.userId, myId),
      ),
    )
    .returning({ pinnedAt: conversationParticipants.pinnedAt });
  if (!row) throw new AppError(CONVERSATION_NOT_FOUND, 404);

  const event: ConversationPinnedEvent = {
    type: 'conversation.pinned',
    conversationId,
    pinnedAt: row.pinnedAt?.toISOString() ?? null,
  };
  await publishToUser(myId, event);
}
