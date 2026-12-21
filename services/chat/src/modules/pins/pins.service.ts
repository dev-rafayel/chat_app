import { and, desc, eq, gt } from 'drizzle-orm';
import type {
  MessagePinnedEvent,
  MessageUnpinnedEvent,
  NewMessageEvent,
  PinnedMessage,
} from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { messages, pinnedMessages } from '../../db/schema.js';
import { publishToParticipants } from '../../utils/deliver.js';
import { saveLine } from '../groups/lines.service.js';
import { memberOf } from '../conversations/membership.js';
import { assertParticipant } from '../messages/history.service.js';
import { notHiddenFor } from '../messages/hide.service.js';
import {
  MESSAGE_NOT_FOUND,
  NOT_PINNED,
} from '../messages/messages.constants.js';
import { toChatMessageWithReply } from '../messages/replies.service.js';
import { hideIfDeleted } from '../../utils/deletedUsers.js';

// PUT /messages/:messageId/pin: any member pins a text message of their
// chat. A new pin adds a "pinned" line and tells everyone live. Already
// pinned: returns that pin, nothing new happens. 404 if it isn't a text
// message of a chat you're in
export async function pinMessage(
  myId: string,
  messageId: string,
): Promise<PinnedMessage> {
  const result = await db.transaction(async (tx) => {
    const [message] = await tx
      .select({
        id: messages.id,
        conversationId: messages.conversationId,
        authorId: messages.authorId,
        body: messages.body,
      })
      .from(messages)
      .where(
        and(
          eq(messages.id, messageId),
          eq(messages.kind, 'text'), // lines can't be pinned
          memberOf(messages.conversationId, myId),
        ),
      );
    if (!message) throw new AppError(MESSAGE_NOT_FOUND, 404);

    const [added] = await tx
      .insert(pinnedMessages)
      .values({
        messageId,
        conversationId: message.conversationId,
        pinnedBy: myId,
      })
      .onConflictDoNothing() // already pinned (maybe by someone else)
      .returning();

    if (!added) {
      const [existing] = await tx
        .select()
        .from(pinnedMessages)
        .where(eq(pinnedMessages.messageId, messageId));
      return { pin: toPin(message, existing!), line: null };
    }

    const line = await saveLine(
      tx,
      message.conversationId,
      myId,
      'message_pinned',
      { replyToId: messageId },
    );
    return { pin: toPin(message, added), line };
  });

  if (result.line) {
    const { conversationId } = result.line;
    const pinned: MessagePinnedEvent = {
      type: 'message.pinned',
      conversationId,
      pin: result.pin,
    };
    const line: NewMessageEvent = {
      type: 'message.new',
      message: await toChatMessageWithReply(db, result.line),
    };
    await publishToParticipants(conversationId, pinned);
    await publishToParticipants(conversationId, line);
  }
  return result.pin;
}

// DELETE /messages/:messageId/pin: any member unpins it; everyone is told
// live. No line. 404 if it isn't pinned in a chat you're in
export async function unpinMessage(
  myId: string,
  messageId: string,
): Promise<string> {
  const [removed] = await db
    .delete(pinnedMessages)
    .where(
      and(
        eq(pinnedMessages.messageId, messageId),
        memberOf(pinnedMessages.conversationId, myId),
      ),
    )
    .returning({ conversationId: pinnedMessages.conversationId });
  if (!removed) throw new AppError(NOT_PINNED, 404);

  const event: MessageUnpinnedEvent = {
    type: 'message.unpinned',
    conversationId: removed.conversationId,
    messageId,
  };
  await publishToParticipants(removed.conversationId, event);
  return removed.conversationId;
}

// GET /conversations/:conversationId/pins: all of them, newest pin first.
// Members only (404 for a stranger, 403 if the admin removed you). After a
// "Delete chat", only pins of messages written since; none you deleted
// for yourself
export async function listPins(
  myId: string,
  conversationId: string,
): Promise<PinnedMessage[]> {
  const { clearedUpTo } = await assertParticipant(conversationId, myId);

  const rows = await db
    .select({
      id: messages.id,
      authorId: messages.authorId,
      body: messages.body,
      pinnedBy: pinnedMessages.pinnedBy,
      pinnedAt: pinnedMessages.pinnedAt,
    })
    .from(pinnedMessages)
    .innerJoin(messages, eq(messages.id, pinnedMessages.messageId))
    .where(
      and(
        eq(pinnedMessages.conversationId, conversationId),
        clearedUpTo ? gt(messages.id, clearedUpTo) : undefined,
        notHiddenFor(myId), // "Delete for me": not in your pinned bar
      ),
    )
    .orderBy(desc(pinnedMessages.pinnedAt), desc(pinnedMessages.messageId));

  return rows.map((r) => toPin(r, r));
}

// a pin in the API shape
function toPin(
  message: { id: string; authorId: string; body: string },
  pin: { pinnedBy: string; pinnedAt: Date },
): PinnedMessage {
  return {
    // a deleted author's text: '' + unavailable
    message: hideIfDeleted({
      id: message.id,
      authorId: message.authorId,
      body: message.body,
    }),
    pinnedBy: pin.pinnedBy,
    pinnedAt: pin.pinnedAt.toISOString(),
  };
}
