import { and, desc, eq, lt } from 'drizzle-orm';
import type { MessagesPage } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type DbOrTx } from '../../db/client.js';
import {
  conversationParticipants,
  messages,
  type Message,
} from '../../db/schema.js';
import { CONVERSATION_NOT_FOUND } from './messages.constants.js';
import { toChatMessage } from './messages.mapper.js';
import type { HistoryQuery } from './messages.types.js';
import { getReactions } from './reaction.service.js';

// 404 (not 403): a stranger shouldn't learn that the chat exists
export async function assertParticipant(
  conversationId: string,
  userId: string,
  executor: DbOrTx = db, // pass tx to check inside a transaction
): Promise<void> {
  const [participant] = await executor
    .select({ userId: conversationParticipants.userId })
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
}

// The newest messages, or the ones older than `before`
export async function getHistory(
  userId: string,
  conversationId: string,
  { before, limit }: HistoryQuery,
): Promise<MessagesPage> {
  await assertParticipant(conversationId, userId);

  const rows = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        before ? lt(messages.id, before) : undefined,
      ),
    )
    .orderBy(desc(messages.id)) // newest first
    .limit(limit + 1); // +1: tells us if there are more

  const page = toPage(rows, limit);

  // + their reactions
  const reactions = await getReactions(page.messages.map((m) => m.id));
  for (const message of page.messages) {
    message.reactions = reactions.get(message.id) ?? [];
  }
  return page;
}

// limit + 1 rows (newest first) -> one page (oldest first) + the cursor
function toPage(rows: Message[], limit: number): MessagesPage {
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;

  return {
    nextCursor: hasMore ? page[page.length - 1]!.id : null, // oldest one sent
    messages: page.reverse().map(toChatMessage), // oldest → newest
  };
}
