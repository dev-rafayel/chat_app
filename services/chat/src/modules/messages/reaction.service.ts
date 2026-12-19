import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { MessageReaction, MessageReactionsEvent } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import {
  conversationParticipants,
  conversations,
  messageReactions,
  messages,
} from '../../db/schema.js';
import { publishToParticipants } from '../../utils/deliver.js';
import { addToOutbox } from '../outbox/outbox.service.js';
import { MESSAGE_NOT_FOUND } from './messages.constants.js';
import { isMember } from '../conversations/membership.js';
import { isMuted } from '../conversations/mute.service.js';
import { reactionRemovedEvent, reactionSetEvent } from './messages.events.js';
import type { ReactableMessage } from './messages.types.js';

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
  const message = await findReactableMessage(userId, messageId);
  const before = await getMyEmoji(userId, messageId);

  if (before !== emoji) {
    try {
      // the reaction and its outbox event in one transaction: both are
      // saved, or neither is (then the relay never sends a half-done change)
      await db.transaction(async (tx) => {
        // one statement, so two quick clicks can't both insert:
        // the 2nd one updates the row the 1st one made
        await tx
          .insert(messageReactions)
          .values({ messageId, userId, emoji })
          .onConflictDoUpdate({
            target: [messageReactions.messageId, messageReactions.userId],
            set: { emoji, createdAt: sql`now()` },
          });

        // no notification when you react to your own message, or when
        // its author muted the chat
        if (
          message.authorId !== userId &&
          !(await isMuted(tx, message.conversationId, message.authorId))
        ) {
          const isGroup = await isGroupChat(tx, message.conversationId);
          await addToOutbox(
            tx,
            reactionSetEvent(message, userId, emoji, isGroup),
          );
        }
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
  return finish(message.conversationId, messageId, changed);
}

// DELETE /messages/:messageId/reaction: remove yours (if you have one)
export async function removeReaction(
  userId: string,
  messageId: string,
): Promise<ReactionResult> {
  const message = await findReactableMessage(userId, messageId);

  // same as setReaction: the delete and its outbox event together
  const removed = await db.transaction(async (tx) => {
    const rows = await tx
      .delete(messageReactions)
      .where(
        and(
          eq(messageReactions.messageId, messageId),
          eq(messageReactions.userId, userId),
        ),
      )
      .returning({ userId: messageReactions.userId });

    // only if there was a reaction to take back (no event for nothing).
    // Your own message never got a notification, so none is sent for it.
    if (rows.length > 0 && message.authorId !== userId) {
      await addToOutbox(
        tx,
        reactionRemovedEvent(message.conversationId, messageId, userId),
      );
    }
    return rows;
  });

  return finish(message.conversationId, messageId, removed.length > 0);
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

// The message, if you may react to it: it exists, isn't
// deleted, and you're in its chat. Anything else is a 404, one answer for
// all, so nothing leaks about other people's messages (like edit/delete).
async function findReactableMessage(
  userId: string,
  messageId: string,
): Promise<ReactableMessage> {
  const [row] = await db
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      authorId: messages.authorId,
      body: messages.body,
    })
    .from(messages)
    .innerJoin(
      conversationParticipants,
      and(
        eq(conversationParticipants.conversationId, messages.conversationId),
        eq(conversationParticipants.userId, userId),
        isMember, // removed from the group: no reacting
      ),
    )
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.kind, 'text'), // no reactions on "X added Y" lines
        isNull(messages.deletedAt),
      ),
    );

  if (!row) {
    throw new AppError(MESSAGE_NOT_FOUND, 404);
  }
  return row;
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

// a group (true) or a direct chat: the notification settings differ
async function isGroupChat(tx: Tx, conversationId: string): Promise<boolean> {
  const [row] = await tx
    .select({ type: conversations.type })
    .from(conversations)
    .where(eq(conversations.id, conversationId));
  return row?.type === 'group';
}
