import { and, count, desc, eq, isNull, lte, sql } from 'drizzle-orm';
import type {
  MessageCreatedKafkaEvent,
  MessageDeletedKafkaEvent,
  ConversationReadKafkaEvent,
  NotificationsPage,
} from '@chat/shared';
import { db } from '../../db/client.js';
import { notifications, type Notification } from '../../db/schema.js';
import { toCursor } from './notifications.cursor.js';
import { toAppNotification } from './notifications.mapper.js';
import type { ListNotificationsQuery } from './notifications.types.js';

// A row's place in the list: newest first by created_at, then id (for rows
// with the same time)
const listPosition = sql`(${notifications.createdAt}, ${notifications.id})`;

// message.created -> a notification for the recipient.
// The same event can arrive twice: the unique (message_id, user_id) index
// makes the 2nd insert do nothing. Returns the new row, or null if it existed.
export async function addMessageNotification(
  event: MessageCreatedKafkaEvent,
): Promise<Notification | null> {
  const [inserted] = await db
    .insert(notifications)
    .values({
      userId: event.recipientId,
      type: 'dm_received',
      actorId: event.authorId,
      conversationId: event.conversationId,
      messageId: event.messageId,
      preview: event.preview,
      createdAt: new Date(event.occurredAt), // when it was sent, not read here
    })
    .onConflictDoNothing({
      target: [notifications.messageId, notifications.userId],
    })
    .returning();

  return inserted ?? null;
}

// message.deleted -> remove its notification. Returns the removed rows
// (empty if there was none, e.g. this delete event came twice).
export async function removeMessageNotification(
  event: MessageDeletedKafkaEvent,
): Promise<Notification[]> {
  return db
    .delete(notifications)
    .where(eq(notifications.messageId, event.messageId))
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
