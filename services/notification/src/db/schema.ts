import { sql } from 'drizzle-orm';
import {
  uuid,
  check,
  text,
  timestamp,
  pgSchema,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const notificationsSchema = pgSchema('notifications');

export const notifications = notificationsSchema.table(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    // the check below allows only these values in the db
    type: text('type').$type<'dm_received'>().notNull(),
    actorId: uuid('actor_id').notNull(),
    conversationId: uuid('conversation_id').notNull(),
    messageId: text('message_id').notNull(),
    preview: text('preview').notNull(),
    // milliseconds (like JS Date): the list cursor carries this exact value
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 })
      .notNull()
      .defaultNow(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [
    check('notifications_type_valid', sql`${t.type} IN ('dm_received')`),
    // activity section, newest first
    index('notifications_user_created_idx').on(t.userId, t.createdAt.desc()),
    // unread msgs count
    index('notifications_user_unread_idx')
      .on(t.userId)
      .where(sql`${t.readAt} IS NULL`),
    // one notification per message per user: Kafka can deliver an event
    // twice, the 2nd insert does nothing. message_id first, so it also finds
    // the row to remove when its msg is deleted.
    uniqueIndex('notifications_message_user_unique').on(t.messageId, t.userId),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
