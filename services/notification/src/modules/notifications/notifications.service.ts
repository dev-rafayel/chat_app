import { eq } from 'drizzle-orm';
import type {
  MessageCreatedKafkaEvent,
  MessageDeletedKafkaEvent,
} from '@chat/shared';
import { db } from '../../db/client.js';
import { notifications, type Notification } from '../../db/schema.js';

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
