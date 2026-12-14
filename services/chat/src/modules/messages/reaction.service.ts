import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { MessageReaction, MessageReactionsEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import {
  conversationParticipants,
  messageReactions,
  messages,
} from '../../db/schema.js';
import { publishToParticipants } from '../../utils/deliver.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';

// What the routes return: the list after the change, and whether anything
// changed (the router logs it; nothing is announced when nothing changed)
type ReactionResult = {
  conversationId: string;
  reactions: MessageReaction[];
  changed: boolean;
};

// PUT /messages/:messageId/reaction { emoji }: set yours, or replace it.
// Picking the same emoji again changes nothing (the client sends DELETE
// to take a reaction back).
export async function setReaction(
  userId: string,
  messageId: string,
  emoji: string,
): Promise<ReactionResult> {
  const conversationId = await findReactableMessage(userId, messageId);
  const before = await getMyEmoji(userId, messageId);

  if (before !== emoji) {
    try {
      // one statement, so two quick clicks can't both insert:
      // the 2nd one updates the row the 1st one made
      await db
        .insert(messageReactions)
        .values({ messageId, userId, emoji })
        .onConflictDoUpdate({
          target: [messageReactions.messageId, messageReactions.userId],
          set: { emoji, createdAt: sql`now()` },
        });
    } catch (err) {
      // deleted between the check above and this insert: the foreign key
      // refuses it. Same answer as if it had never existed.
      if (isForeignKeyViolation(err)) {
        throw new AppError(MESSAGE_NOT_FOUND, 404);
      }
      throw err;
    }
  }

  const changed = before !== emoji;
  return finish(conversationId, messageId, changed);
}

// DELETE /messages/:messageId/reaction: remove yours (if you have one)
export async function removeReaction(
  userId: string,
  messageId: string,
): Promise<ReactionResult> {
  const conversationId = await findReactableMessage(userId, messageId);

  const removed = await db
    .delete(messageReactions)
    .where(
      and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
      ),
    )
    .returning({ userId: messageReactions.userId });

  return finish(conversationId, messageId, removed.length > 0);
}

// Reactions of many messages in ONE query (a history page): never one query
// per message. Messages without reactions get an empty list.
export async function getReactions(
  messageIds: string[],
): Promise<Map<string, MessageReaction[]>> {
  const byMessage = new Map<string, MessageReaction[]>(
    messageIds.map((id) => [id, []]),
  );
  if (messageIds.length === 0) return byMessage;

  const rows = await db
    .select({
      messageId: messageReactions.messageId,
      userId: messageReactions.userId,
      emoji: messageReactions.emoji,
    })
    .from(messageReactions)
    .where(inArray(messageReactions.messageId, messageIds))
    .orderBy(asc(messageReactions.createdAt)); // stable order: oldest first

  for (const { messageId, userId, emoji } of rows) {
    byMessage.get(messageId)?.push({ userId, emoji });
  }
  return byMessage;
}

// The message's conversation, if you may react to it: it exists, isn't
// deleted, and you're in its chat. Anything else is a 404, one answer for
// all, so nothing leaks about other people's messages (like edit/delete).
async function findReactableMessage(
  userId: string,
  messageId: string,
): Promise<string> {
  const [row] = await db
    .select({ conversationId: messages.conversationId })
    .from(messages)
    .innerJoin(
      conversationParticipants,
      and(
        eq(conversationParticipants.conversationId, messages.conversationId),
        eq(conversationParticipants.userId, userId),
      ),
    )
    .where(and(eq(messages.id, messageId), isNull(messages.deletedAt)));

  if (!row) {
    throw new AppError(MESSAGE_NOT_FOUND, 404);
  }
  return row.conversationId;
}

// your current emoji on this message, or null
async function getMyEmoji(
  userId: string,
  messageId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ emoji: messageReactions.emoji })
    .from(messageReactions)
    .where(
      and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
      ),
    );
  return row?.emoji ?? null;
}

// The list after the change; if something changed, both people's tabs get
// it live. The whole list each time (see MessageReactionsEvent).
async function finish(
  conversationId: string,
  messageId: string,
  changed: boolean,
): Promise<ReactionResult> {
  const reactions = (await getReactions([messageId])).get(messageId) ?? [];

  if (changed) {
    const event: MessageReactionsEvent = {
      type: 'message.reactions',
      conversationId,
      messageId,
      reactions,
    };
    await publishToParticipants(conversationId, event);
  }

  return { conversationId, reactions, changed };
}

// Postgres error 23503 (drizzle may wrap it: then it's on .cause)
function isForeignKeyViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23503' || err?.cause?.code === '23503';
}
