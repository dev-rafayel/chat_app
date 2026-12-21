import { and, desc, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import type { MessageSearchResult } from '@chat/shared';
import { db } from '../../db/client.js';
import { messages } from '../../db/schema.js';
import { assertParticipant } from './history.service.js';
import { SEARCH_RESULTS_MAX } from './messages.constants.js';
import type { SearchQuery } from './messages.types.js';
import { notHiddenFor } from './hide.service.js';

// In LIKE, % and _ are wildcards and \ escapes them. Typed by the user they
// must mean themselves: "50%" finds "50%", not "50 anything"
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// GET /conversations/:conversationId/messages/search?q=: text messages
// that contain q (any case), newest first. Lines ("Ann added Bob") and
// deleted messages are skipped; removed from a group = only up to the
// "removed" line, and after a "Delete chat" only newer ones, the same as
// the history. ILIKE reads every message of the chat: fine for a chat's
// few thousand; a big app would add a trigram or full-text index
export async function searchMessages(
  userId: string,
  conversationId: string,
  { q }: SearchQuery,
): Promise<MessageSearchResult> {
  const { removedLineId, clearedUpTo } = await assertParticipant(
    conversationId,
    userId,
    db,
    {
      allowRemoved: true,
    },
  );

  const rows = await db
    .select({
      id: messages.id,
      authorId: messages.authorId,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.kind, 'text'),
        isNull(messages.deletedAt),
        sql`${messages.body} ILIKE ${likePattern(q)} ESCAPE '\\'`,
        removedLineId ? lte(messages.id, removedLineId) : undefined,
        clearedUpTo ? gt(messages.id, clearedUpTo) : undefined,
        notHiddenFor(userId), // "Delete for me"
      ),
    )
    .orderBy(desc(messages.id)) // newest first
    .limit(SEARCH_RESULTS_MAX + 1); // +1: tells us if there are more

  return {
    matches: rows.slice(0, SEARCH_RESULTS_MAX).map((r) => ({
      id: r.id,
      authorId: r.authorId,
      createdAt: r.createdAt.toISOString(),
    })),
    more: rows.length > SEARCH_RESULTS_MAX,
  };
}
