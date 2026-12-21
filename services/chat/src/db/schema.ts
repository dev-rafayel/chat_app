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
  boolean,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { GroupAddPolicy, MessageKind } from '@chat/shared';

export const chatSchema = pgSchema('chat');

export const conversations = chatSchema.table(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // direct chats only: the two people, sorted (null in groups)
    userAId: uuid('user_a_id'),
    userBId: uuid('user_b_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    type: text('type').$type<'direct' | 'group'>().notNull().default('direct'),
    title: text('title'), // groups only
    // groups only: the photo's URL (/conversations/photos/<file>); null = none
    avatarUrl: text('avatar_url'),
    createdBy: uuid('created_by'), // groups only: who made it
    // groups only, set by the admins: only admins can write / add people.
    // (direct chats keep the defaults and never read them)
    onlyAdminsSend: boolean('only_admins_send').notNull().default(false),
    onlyAdminsAdd: boolean('only_admins_add').notNull().default(true),
  },
  (t) => [
    // NULLs are distinct in a unique index, and a check that gives NULL
    // passes: so these two only apply to direct chats, not groups
    unique('conversations_pair_unique').on(t.userAId, t.userBId),
    check('conversations_user_order', sql`${t.userAId} < ${t.userBId}`),
    check('conversations_type_valid', sql`${t.type} IN ('direct', 'group')`),
    // direct: both people, no title. group: no pair, a title and a creator
    check(
      'conversations_shape',
      sql`(${t.type} = 'direct' AND ${t.userAId} IS NOT NULL AND ${t.userBId} IS NOT NULL AND ${t.title} IS NULL)
       OR (${t.type} = 'group' AND ${t.userAId} IS NULL AND ${t.userBId} IS NULL AND ${t.title} IS NOT NULL AND ${t.createdBy} IS NOT NULL)`,
    ),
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
    // owner = made the group (can remove people). Direct chats: both member
    role: text('role').$type<'owner' | 'member'>().notNull().default('member'),
    joinedAt: timestamp('joined_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    // NULL: a member. Set: the admin removed them, and this is the id of the
    // "X removed Y" line. The group stays in their list, read-only: they
    // see messages up to this line, nothing newer, and can't act in it
    removedLineId: text('removed_line_id'),
    // you muted this chat: no notifications from it, except @mentions
    muted: boolean('muted').notNull().default(false),
    // you pinned this chat to the top of your list (when: the newest pin
    // comes first). NULL: not pinned. Only you see it
    pinnedAt: timestamp('pinned_at', { withTimezone: true }),
    // "Delete chat" (direct chats): the id of the newest message when you
    // deleted it. You only see messages after it; the other person still
    // sees everything. NULL: never deleted
    clearedUpTo: text('cleared_up_to'),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_participants_user_idx').on(t.userId),
    check(
      'conversation_participants_role_valid',
      sql`${t.role} IN ('owner', 'member')`,
    ),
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
    // 'text': written by authorId. The others are group lines, where
    // authorId did something (see MessageKind in @chat/shared)
    kind: text('kind').$type<MessageKind>().notNull().default('text'),
    // member_added / member_removed: who. NULL for the rest
    userIds: uuid('user_ids').array(),
    body: text('body').notNull(),
    clientMsgId: uuid('client_msg_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    editedAt: timestamp('edited_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    // a reply: the message it answers (same chat, kind 'text'). No foreign
    // key: deleting that message removes its row, and the reply keeps the
    // id to show "Deleted message"
    replyToId: text('reply_to_id'),
    // groups: who the text @mentions (members only, never the author).
    // NULL = nobody
    mentionIds: uuid('mention_ids').array(),
  },
  (t) => [
    unique('messages_author_client_msg_unique').on(t.authorId, t.clientMsgId),
    check('messages_id_ulid_length', sql`char_length(${t.id}) = 26`),
    check(
      'messages_kind_valid',
      sql`${t.kind} IN ('text', 'member_added', 'member_removed', 'member_left', 'title_changed', 'group_created', 'admin_changed', 'admin_dismissed', 'message_pinned', 'photo_changed')`,
    ),
    // text: 1-1000 characters. title_changed / group_created: the title (1-64).
    // member_added / member_removed / admin_changed / admin_dismissed:
    // empty body, 1+ ids. member_left: empty
    // body (authorId is who left). photo_changed: '' = a new group photo,
    // 'removed' = the photo was taken away
    check(
      'messages_kind_shape',
      sql`CASE ${t.kind}
        WHEN 'text' THEN char_length(${t.body}) BETWEEN 1 AND 1000 AND ${t.userIds} IS NULL
        WHEN 'title_changed' THEN char_length(${t.body}) BETWEEN 1 AND 64 AND ${t.userIds} IS NULL
        WHEN 'group_created' THEN char_length(${t.body}) BETWEEN 1 AND 64 AND ${t.userIds} IS NULL
        WHEN 'member_left' THEN ${t.body} = '' AND ${t.userIds} IS NULL
        WHEN 'photo_changed' THEN ${t.body} IN ('', 'removed') AND ${t.userIds} IS NULL
        WHEN 'message_pinned' THEN ${t.body} = '' AND ${t.userIds} IS NULL AND ${t.replyToId} IS NOT NULL
        ELSE ${t.body} = '' AND cardinality(${t.userIds}) >= 1
      END`,
    ),
    // a reply is text; the only line with one is "pinned" (the pinned
    // message)
    check(
      'messages_reply_text_only',
      sql`${t.replyToId} IS NULL OR ${t.kind} IN ('text', 'message_pinned')`,
    ),
    // only text mentions anyone
    check(
      'messages_mentions_text_only',
      sql`${t.mentionIds} IS NULL OR ${t.kind} = 'text'`,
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

// Pinned messages of a chat: any number, shown newest pin first. Any
// member can pin and unpin. Deleting the message (or the chat) removes
// its pin (cascade)
export const pinnedMessages = chatSchema.table(
  'pinned_messages',
  {
    // a message is pinned once
    messageId: text('message_id')
      .primaryKey()
      .references(() => messages.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    pinnedBy: uuid('pinned_by').notNull(),
    pinnedAt: timestamp('pinned_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // a chat's pins, newest first
    index('pinned_messages_conversation_idx').on(
      t.conversationId,
      t.pinnedAt.desc(),
    ),
  ],
);

export type PinnedMessageRow = typeof pinnedMessages.$inferSelect;

// "Delete for me": messages a user hid from themselves. Everyone else still
// sees them. Deleting the message for everyone removes these rows too.
export const hiddenMessages = chatSchema.table(
  'hidden_messages',
  {
    messageId: text('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    hiddenAt: timestamp('hidden_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  // (message, user) first: "is this message hidden for me?" is one index
  // lookup per message (see notHiddenFor)
  (t) => [primaryKey({ columns: [t.messageId, t.userId] })],
);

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

// Settings → Privacy kept by the chat service (it's the one that checks
// them). No row = the defaults (everyone can add you to groups)
export const userSettings = chatSchema.table(
  'user_settings',
  {
    userId: uuid('user_id').primaryKey(),
    // who can put you in a group (createGroup, addMembers)
    groupAdd: text('group_add')
      .$type<GroupAddPolicy>()
      .notNull()
      .default('everyone'),
  },
  (t) => [
    check(
      'user_settings_group_add_valid',
      sql`${t.groupAdd} IN ('everyone', 'contacts', 'nobody')`,
    ),
  ],
);
