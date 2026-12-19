import { and, count, desc, eq, isNull, lte, sql } from 'drizzle-orm';
import type {
  MessageCreatedKafkaEvent,
  MessageDeletedKafkaEvent,
  ConversationDeletedKafkaEvent,
  ConversationReadKafkaEvent,
  NotificationsPage,
  ReactionRemovedKafkaEvent,
  ReactionSetKafkaEvent,
  NotificationSettings,
} from '@chat/shared';
import { db } from '../../db/client.js';
import { notifications, type Notification } from '../../db/schema.js';
import { toCursor } from './notifications.cursor.js';
import { toAppNotification } from './notifications.mapper.js';
import { getSettings, settingsFor } from './settings.service.js';
import type { ListNotificationsQuery } from './notifications.types.js';

// A row's place in the list: newest first by created_at, then id (for rows
// with the same time)
const listPosition = sql`(${notifications.createdAt}, ${notifications.id})`;

// message.created -> a notification for each recipient (everyone in the
// chat but the author): "mention" for those it @mentions, else dm_received.
// Who gets one (see wantsMessage): their Settings → Notifications, and
// whether they muted the chat. The same event can arrive twice: the unique
// (message_id, user_id, type, actor_id) index makes a repeat insert skip the rows that
// exist. Returns the new rows ([] if they all existed).
export async function addMessageNotification(
  event: MessageCreatedKafkaEvent,
): Promise<Notification[]> {
  const settings = await settingsFor(event.recipientIds);
  const notified = event.recipientIds.filter((id) =>
    wantsMessage(event, id, settings.get(id)!),
  );
  if (notified.length === 0) return []; // nobody wants this one

  return db
    .insert(notifications)
    .values(
      notified.map((userId) => ({
        userId,
        // "mentioned you" only with mention notifications on; otherwise it
        // came through as a plain message
        type:
          event.mentionIds.includes(userId) &&
          settings.get(userId)!.groupMentions
            ? ('mention' as const)
            : ('dm_received' as const),
        actorId: event.authorId,
        conversationId: event.conversationId,
        messageId: event.messageId,
        preview: event.preview,
        createdAt: new Date(event.occurredAt), // when it was sent, not read here
      })),
    )
    .onConflictDoNothing({
      // the unique index's columns (actorId = the author here)
      target: [
        notifications.messageId,
        notifications.userId,
        notifications.type,
        notifications.actorId,
      ],
    })
    .returning();
}

// Does this recipient get a notification for this message?
// 1. @mentioned, with mention notifications on: yes (even in a muted chat,
//    or with group messages off)
// 2. muted the chat: no
// 3. otherwise: their "show notifications" for this kind of chat
function wantsMessage(
  event: MessageCreatedKafkaEvent,
  userId: string,
  settings: NotificationSettings,
): boolean {
  if (event.mentionIds.includes(userId) && settings.groupMentions) return true;
  if (event.mutedIds.includes(userId)) return false;
  return event.isGroup ? settings.groupMessages : settings.directMessages;
}

// message.deleted -> remove its notifications (the message one, and any
// reaction to it). Returns the removed rows
// (empty if there was none, e.g. this delete event came twice).
export async function removeMessageNotification(
  event: MessageDeletedKafkaEvent,
): Promise<Notification[]> {
  return db
    .delete(notifications)
    .where(eq(notifications.messageId, event.messageId))
    .returning();
}

// A group was deleted: all its notifications go (for everyone)
export async function removeConversationNotifications(
  event: ConversationDeletedKafkaEvent,
): Promise<Notification[]> {
  return db
    .delete(notifications)
    .where(eq(notifications.conversationId, event.conversationId))
    .returning();
}

// What a reaction event changed, for the live updates: the notification
// that was replaced or removed, and the new one. null = nothing there.
export type ReactionNotificationChange = {
  removed: Notification | null;
  added: Notification | null;
};

export async function setReactionNotification(
  event: ReactionSetKafkaEvent,
): Promise<ReactionNotificationChange> {
  const occurredAt = new Date(event.occurredAt);

  // the author turned reaction notifications off for this kind of chat
  const settings = await getSettings(event.authorId);
  if (!(event.isGroup ? settings.groupReactions : settings.directReactions)) {
    return { removed: null, added: null };
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.messageId, event.messageId),
          eq(notifications.userId, event.authorId),
          eq(notifications.type, 'reaction'),
          eq(notifications.actorId, event.actorId),
        ),
      );

    // this exact event was already handled (Kafka delivered it twice)
    if (
      existing &&
      existing.emoji === event.emoji &&
      existing.createdAt.getTime() === occurredAt.getTime()
    ) {
      return { removed: null, added: null };
    }

    let removed: Notification | null = null;
    if (existing) {
      [removed = null] = await tx
        .delete(notifications)
        .where(eq(notifications.id, existing.id))
        .returning();
    }

    const [added] = await tx
      .insert(notifications)
      .values({
        userId: event.authorId,
        type: 'reaction',
        actorId: event.actorId,
        conversationId: event.conversationId,
        messageId: event.messageId,
        preview: event.preview,
        emoji: event.emoji,
        createdAt: occurredAt, // when they reacted, not when it was read here
      })
      .returning();

    return { removed, added: added ?? null };
  });
}

// message.reaction_removed -> remove the notification that reaction made.
// Empty if there was none (e.g. this event came twice).
export async function removeReactionNotification(
  event: ReactionRemovedKafkaEvent,
): Promise<Notification[]> {
  return db
    .delete(notifications)
    .where(
      and(
        eq(notifications.messageId, event.messageId),
        eq(notifications.type, 'reaction'),
        eq(notifications.actorId, event.actorId),
      ),
    )
    .returning();
}

// conversation.read -> mark the reader's unread notifications from that chat
// as read, up to the message they saw (a newer one stays unread).
// ULIDs sort by time, so "up to" is a text <=. Returns how many changed.
export async function markConversationRead(
  event: ConversationReadKafkaEvent,
): Promise<number> {
  const marked = await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(notifications.userId, event.userId),
        eq(notifications.conversationId, event.conversationId),
        isNull(notifications.readAt),
        lte(notifications.messageId, event.messageId),
      ),
    )
    .returning({ id: notifications.id });
  return marked.length;
}

// unread = read_at is null (uses the notifications_user_unread_idx index)
export async function countUnread(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.count ?? 0;
}

// The newest notifications, or the ones after the `before` cursor (from the
// previous page). Sorted by created_at, then id for rows with the same time.
export async function listNotifications(
  userId: string,
  { before, limit }: ListNotificationsQuery,
): Promise<NotificationsPage> {
  const cursorPosition = before
    ? sql`(${before.createdAt}::timestamptz, ${before.id}::uuid)`
    : undefined;
  const olderThanBefore = cursorPosition
    ? sql`${listPosition} < ${cursorPosition}`
    : undefined;

  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), olderThanBefore))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit + 1); // +1: tells us if there are more

  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    notifications: page.map(toAppNotification),
    // the oldest one sent: the next page starts after it
    nextCursor: hasMore ? toCursor(page[page.length - 1]!) : null,
  };
}

// Marks everything created up to `upTo` as read. Not "all unread": one that
// arrived after the list was loaded wasn't seen yet, so it stays unread.
// Returns the new unread count (0 unless newer ones arrived meanwhile).
export async function markRead(userId: string, upTo: string): Promise<number> {
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(
      and(
        eq(notifications.userId, userId),
        isNull(notifications.readAt),
        lte(notifications.createdAt, new Date(upTo)),
      ),
    );
  return countUnread(userId);
}
