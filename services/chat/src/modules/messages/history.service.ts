import { and, desc, eq, gt, lt, lte } from 'drizzle-orm';
import type { MessagesPage } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx } from '../../db/client.js';
import {
  conversationParticipants,
  messages,
  type Message,
} from '../../db/schema.js';
import {
  CONVERSATION_NOT_FOUND,
  REMOVED_FROM_GROUP,
} from './messages.constants.js';
import { toChatMessages } from './replies.service.js';
import type { HistoryQuery } from './messages.types.js';
import { getReactions } from './reaction.service.js';
import { notHiddenFor } from './hide.service.js';

// 404 (not 403): a stranger shouldn't learn that the chat exists.
// Someone the admin removed gets 403 (they know the group: it's in their
// list), unless allowRemoved (reading what they could see). Returns where
// their history ends (the "removed" line's id, or null for a member) and
// where it starts (clearedUpTo: they deleted the chat; only newer ones)
export async function assertParticipant(
  conversationId: string,
  userId: string,
  executor: DbOrTx = db, // pass tx to check inside a transaction
  { allowRemoved = false } = {},
): Promise<{ removedLineId: string | null; clearedUpTo: string | null }> {
  const [participant] = await executor
    .select({
      removedLineId: conversationParticipants.removedLineId,
      clearedUpTo: conversationParticipants.clearedUpTo,
    })
    .from(conversationParticipants)
    .where(
      and(
        eq(conversationParticipants.conversationId, conversationId),
        eq(conversationParticipants.userId, userId),
      ),
    );

  if (!participant) {
    throw new AppError(CONVERSATION_NOT_FOUND, 404);
  }
  if (participant.removedLineId && !allowRemoved) {
    throw new AppError(REMOVED_FROM_GROUP, 403);
  }
  return participant;
}

// The newest messages, or the ones older than `before`
export async function getHistory(
  userId: string,
  conversationId: string,
  { before, limit }: HistoryQuery,
): Promise<MessagesPage> {
  // removed from a group: only up to the "removed" line. Deleted the
  // chat: only what came after
  const { removedLineId, clearedUpTo } = await assertParticipant(
    conversationId,
    userId,
    db,
    {
      allowRemoved: true,
    },
  );

  const rows = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        before ? lt(messages.id, before) : undefined,
        removedLineId ? lte(messages.id, removedLineId) : undefined,
        clearedUpTo ? gt(messages.id, clearedUpTo) : undefined,
        notHiddenFor(userId), // "Delete for me"
      ),
    )
    .orderBy(desc(messages.id)) // newest first
    .limit(limit + 1); // +1: tells us if there are more

  const page = await toPage(rows, limit, userId);

  // + their reactions
  const reactions = await getReactions(page.messages.map((m) => m.id));
  for (const message of page.messages) {
    message.reactions = reactions.get(message.id) ?? [];
  }
  return page;
}

// limit + 1 rows (newest first) -> one page (oldest first) + the cursor
// (+ the quotes of replies, as viewerId sees them)
async function toPage(
  rows: Message[],
  limit: number,
  viewerId: string,
): Promise<MessagesPage> {
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;

  return {
    nextCursor: hasMore ? page[page.length - 1]!.id : null, // oldest one sent
    messages: await toChatMessages(db, page.reverse(), viewerId), // oldest → newest
  };
}
