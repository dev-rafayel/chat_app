import { and, eq, inArray } from 'drizzle-orm';
import type { ChatMessage, ReplyPreview } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import type { DbOrTx } from '../../db/client.js';
import { messages, type Message } from '../../db/schema.js';
import { CANNOT_REPLY } from './messages.constants.js';
import { toChatMessage } from './messages.mapper.js';
import { hideIfDeleted } from '../../utils/deletedUsers.js';
import { notHiddenFor } from './hide.service.js';

// Rows -> API messages, with the quote of each reply. One query for all of
// them, whatever the count. viewerId: who reads them (history); a quote of a
// message they deleted "for me" comes back as deleted, as in their chat
export async function toChatMessages(
  executor: DbOrTx,
  rows: Message[],
  viewerId?: string,
): Promise<ChatMessage[]> {
  const ids = [...new Set(rows.flatMap((r) => r.replyToId ?? []))];
  const quoted = ids.length
    ? await executor
        .select({
          id: messages.id,
          authorId: messages.authorId,
          body: messages.body,
        })
        .from(messages)
        .where(
          viewerId
            ? and(inArray(messages.id, ids), notHiddenFor(viewerId))
            : inArray(messages.id, ids),
        )
    : [];
  const byId = new Map(quoted.map((q) => [q.id, q]));

  return rows.map((row) => {
    const message = toChatMessage(row);
    if (row.replyToId) {
      const q = byId.get(row.replyToId);
      // not found: it was deleted after the reply was sent, or the viewer
      // hid it (only texts can be quoted: a deleted author's is hidden)
      message.replyTo = q
        ? hideIfDeleted({
            id: q.id,
            deleted: false,
            authorId: q.authorId,
            body: q.body,
          })
        : { id: row.replyToId, deleted: true };
    }
    return message;
  });
}

// One row -> one API message (see toChatMessages)
export async function toChatMessageWithReply(
  executor: DbOrTx,
  row: Message,
): Promise<ChatMessage> {
  const [message] = await toChatMessages(executor, [row]);
  return message!;
}

// Before saving a reply: the message it answers must be text in the same
// chat. 400 otherwise (missing, another chat, or a group line). Returns the
// quote, so the caller doesn't load it again
export async function assertCanReplyTo(
  executor: DbOrTx,
  conversationId: string,
  replyToId: string,
): Promise<ReplyPreview> {
  const [quoted] = await executor
    .select({ authorId: messages.authorId, body: messages.body })
    .from(messages)
    .where(
      and(
        eq(messages.id, replyToId),
        eq(messages.conversationId, conversationId),
        eq(messages.kind, 'text'),
      ),
    );
  if (!quoted) throw new AppError(CANNOT_REPLY, 400);
  return { id: replyToId, deleted: false, ...quoted };
}
