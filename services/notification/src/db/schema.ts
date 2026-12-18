import { sql } from 'drizzle-orm';
import {
  uuid,
  boolean,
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
    // mention: a message that @mentions you (instead of dm_received)
    type: text('type')
      .$type<'dm_received' | 'mention' | 'reaction'>()
      .notNull(),
    actorId: uuid('actor_id').notNull(),
    conversationId: uuid('conversation_id').notNull(),
    messageId: text('message_id').notNull(),
    preview: text('preview').notNull(),
    // the reaction's emoji; null for dm_received (see the check below)
    emoji: text('emoji'),
    // milliseconds (like JS Date): the list cursor carries this exact value
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 })
      .notNull()
      .defaultNow(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [
    check(
      'notifications_type_valid',
      sql`${t.type} IN ('dm_received', 'mention', 'reaction')`,
    ),
    // a reaction always has its emoji, a message notification never does
    check(
      'notifications_emoji_matches_type',
      sql`(${t.type} = 'reaction') = (${t.emoji} IS NOT NULL)`,
    ),
    // activity section, newest first
    index('notifications_user_created_idx').on(t.userId, t.createdAt.desc()),
    // unread msgs count
    index('notifications_user_unread_idx')
      .on(t.userId)
      .where(sql`${t.readAt} IS NULL`),
    // one notification per message, user, type and actor: Kafka can deliver
    // an event twice, the 2nd insert does nothing.
    // - type: a message notification and a reaction to it don't clash
    // - actor: in a group, Ann's and Bob's reactions to your message are
    //   two notifications, not one replacing the other. (For a message
    //   notification the actor is always its author: still one per message.)
    // message_id first, so it also finds the rows to remove when its msg
    // is deleted.
    uniqueIndex('notifications_message_user_type_actor_unique').on(
      t.messageId,
      t.userId,
      t.type,
      t.actorId,
    ),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

// Settings → Notifications: one row per user who changed something. No row
// = everything on (DEFAULT_NOTIFICATION_SETTINGS in @chat/shared)
export const notificationSettings = notificationsSchema.table(
  'notification_settings',
  {
    userId: uuid('user_id').primaryKey(),
    directMessages: boolean('direct_messages').notNull().default(true),
    directReactions: boolean('direct_reactions').notNull().default(true),
    groupMessages: boolean('group_messages').notNull().default(true),
    groupReactions: boolean('group_reactions').notNull().default(true),
    // an @mention notifies even with group messages off or the chat muted
    groupMentions: boolean('group_mentions').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);
