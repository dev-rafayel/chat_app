import {
  uuid,
  check,
  timestamp,
  pgSchema,
  unique,
  text,
  primaryKey,
  index,
  bigint,
  jsonb,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const chatSchema = pgSchema('chat');

export const conversations = chatSchema.table(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userAId: uuid('user_a_id').notNull(),
    userBId: uuid('user_b_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
  },
  (t) => [
    unique('conversations_pair_unique').on(t.userAId, t.userBId),
    check('conversations_user_order', sql`${t.userAId} < ${t.userBId}`),
  ],
);

export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;

export const conversationParticipants = chatSchema.table(
  'conversation_participants',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    lastReadMessageId: text('last_read_message_id'),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_participants_user_idx').on(t.userId),
  ],
);

export type Participant = typeof conversationParticipants.$inferSelect;
export type NewParticipant = typeof conversationParticipants.$inferInsert;

export const messages = chatSchema.table(
  'messages',
  {
    id: text('id').primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').notNull(),
    body: text('body').notNull(),
    clientMsgId: uuid('client_msg_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    unique('messages_author_client_msg_unique').on(t.authorId, t.clientMsgId),
    check('messages_id_ulid_length', sql`char_length(${t.id}) = 26`),
    check(
      'messages_body_length',
      sql`char_length(${t.body}) BETWEEN 1 AND 1000`,
    ),
    index('messages_conversation_idx').on(t.conversationId, t.id.desc()),
  ],
);

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

// One reaction per person per message (the primary key): picking another
// emoji replaces it (upsert). Soft-deleting a message deletes these in the
// same transaction; the cascade covers a hard delete.
export const messageReactions = chatSchema.table(
  'message_reactions',
  {
    messageId: text('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    emoji: text('emoji').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.messageId, t.userId] }),
    check(
      'message_reactions_emoji_length',
      sql`char_length(${t.emoji}) BETWEEN 1 AND 32`,
    ),
  ],
);

export type MessageReaction = typeof messageReactions.$inferSelect;
export type NewMessageReaction = typeof messageReactions.$inferInsert;

// Your favorite people: a filter on your chat list. Only you see your list.
export const favorites = chatSchema.table(
  'favorites',
  {
    userId: uuid('user_id').notNull(), // whose list it is
    favoriteUserId: uuid('favorite_user_id').notNull(), // who is in it
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // one row per pair; starts with user_id, so it also finds "my favorites"
    primaryKey({ columns: [t.userId, t.favoriteUserId] }),
    check('favorites_not_self', sql`${t.userId} <> ${t.favoriteUserId}`),
  ],
);

export type Favorite = typeof favorites.$inferSelect;

// People you blocked: they can't message you and don't see you online.
export const blocks = chatSchema.table(
  'blocks',
  {
    userId: uuid('user_id').notNull(), // who blocked
    blockedUserId: uuid('blocked_user_id').notNull(), // who is blocked
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // one row per pair; finds "my blocked list" and "did A block B?"
    primaryKey({ columns: [t.userId, t.blockedUserId] }),
    check('blocks_not_self', sql`${t.userId} <> ${t.blockedUserId}`),
  ],
);

export type Block = typeof blocks.$inferSelect;

// Events waiting to be sent to Kafka. Written in the same transaction as the
// change they describe; the relay sends rows with sent_at NULL, oldest first.
export const outbox = chatSchema.table(
  'outbox',
  {
    // increasing number: the relay sends in this order
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    topic: text('topic').notNull(), // e.g. 'chat.messages'
    key: text('key').notNull(), // Kafka key: picks the partition
    payload: jsonb('payload').notNull(), // the event itself
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    sentAt: timestamp('sent_at', { withTimezone: true }), // NULL = not sent yet
  },
  (t) => [
    // relay: "unsent rows by id" reads only the unsent ones
    index('outbox_unsent_idx')
      .on(t.id)
      .where(sql`${t.sentAt} IS NULL`),
  ],
);

export type OutboxRow = typeof outbox.$inferSelect;
export type NewOutboxRow = typeof outbox.$inferInsert;
