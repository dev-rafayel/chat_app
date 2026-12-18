import { and, eq, isNull, sql, type SQL } from 'drizzle-orm';
import { conversationParticipants } from '../../db/schema.js';

// A participant row is a MEMBER only while removed_line_id is NULL. Someone
// the admin removed keeps their row (the group stays in their list,
// read-only), so every "who's in it" question must use these.

// in a WHERE on conversation_participants: only members
export const isMember = isNull(conversationParticipants.removedLineId);

// in a WHERE on messages (or anything with a conversation id): userId is a
// member of that chat right now
export function memberOf(conversationId: SQL | unknown, userId: string): SQL {
  return sql`exists (
    select 1 from ${conversationParticipants}
    where ${and(
      sql`${conversationParticipants.conversationId} = ${conversationId}`,
      eq(conversationParticipants.userId, userId),
      isMember,
    )}
  )`;
}
