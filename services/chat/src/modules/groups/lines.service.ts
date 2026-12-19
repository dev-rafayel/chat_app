import type { Tx } from '../../db/client.js';
import type { MessageKind, NewMessageEvent } from '@chat/shared';
import { type Message, messages, conversations } from '../../db/schema.js';
import { newMessageId } from '../../utils/messageId.js';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { toChatMessage } from '../messages/messages.mapper.js';
import { publishToUser } from '../../utils/deliver.js';
import { logger } from '../../utils/logger.js';

// Group lines ("X added Y", "X left", ...): saved like messages, sent live

// Saves a group line (see MessageKind: "X added Y", "X left", ...) and
// makes it the chat's newest message. No outbox event: it notifies nobody
export async function saveLine(
  tx: Tx,
  conversationId: string,
  authorId: string,
  kind: Exclude<MessageKind, 'text'>,
  {
    userIds,
    body = '',
    replyToId,
  }: { userIds?: string[]; body?: string; replyToId?: string } = {},
): Promise<Message> {
  const [line] = await tx
    .insert(messages)
    .values({
      id: newMessageId(),
      conversationId,
      authorId,
      kind,
      userIds: userIds ?? null,
      body,
      replyToId: replyToId ?? null, // message_pinned: the pinned message
      clientMsgId: randomUUID(), // only the author's retries use it
    })
    .returning();
  await tx
    .update(conversations)
    .set({ lastMessageAt: line!.createdAt })
    .where(eq(conversations.id, conversationId));
  return line!;
}
// After the commit: a saved line to these people, live (message.new), like
// a message. A failed publish is only logged: the line is in the history
export async function deliverLine(
  line: Message,
  userIds: string[],
): Promise<void> {
  const event: NewMessageEvent = {
    type: 'message.new',
    message: toChatMessage(line),
  };
  const results = await Promise.allSettled(
    userIds.map((id) => publishToUser(id, event)),
  );
  if (results.some((r) => r.status === 'rejected')) {
    logger.error(
      { conversationId: line.conversationId, messageId: line.id },
      'group line publish failed',
    );
  }
}
