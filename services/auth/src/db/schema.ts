import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  index,
  integer,
  smallint,
} from 'drizzle-orm/pg-core';

export const authSchema = pgSchema('auth');

export const users = authSchema.table(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    phone: text('phone'),
    email: text('email').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    avatarUrl: text('avatar_url'),
    // NULL until the user picks one (the welcome screen after the first
    // sign-in); until then the app shows the username
    displayName: text('display_name'),
    // Privacy: false = others never see you online
    showOnline: boolean('show_online').notNull().default(true),
    // Privacy: who sees your phone number in your contact info.
    // 'nobody' by default: a number is never shown until you choose to
    // (later maybe 'chats': only people you have a direct chat with)
    phoneVisibility: text('phone_visibility', { enum: ['everyone', 'nobody'] })
      .notNull()
      .default('nobody'),
    // Birthday, like Telegram: day and month, the year is optional. Three
    // numbers, not a date: a date can't leave the year out. All NULL = not
    // set (checked below)
    birthDay: smallint('birth_day'), // 1-31
    birthMonth: smallint('birth_month'), // 1-12
    birthYear: smallint('birth_year'), // NULL = they don't show the year
    // Privacy: who sees your birthday. 'everyone' by default: unlike the
    // phone it's only there if you typed it in yourself
    birthdayVisibility: text('birthday_visibility', {
      enum: ['everyone', 'nobody'],
    })
      .notNull()
      .default('everyone'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  // Indexes and constraints that involve more than a single column flag.
  (t) => [
    // Usernames are unique case-insensitively among active (not deleted) users,
    // so a deleted account's name can be taken again.
    uniqueIndex('users_username_lower_idx')
      .on(sql`lower(${t.username})`)
      .where(sql`${t.deletedAt} IS NULL`),
    uniqueIndex('users_email_lower_idx')
      .on(sql`lower(${t.email})`)
      .where(sql`${t.deletedAt} IS NULL`),
    uniqueIndex('users_phone_idx')
      .on(t.phone)
      .where(sql`${t.deletedAt} IS NULL`),
    check('users_phone_e164', sql`${t.phone} ~ '^\\+[1-9][0-9]{6,14}$'`),
    check('users_username_format', sql`${t.username} ~ '^[A-Za-z0-9_]{3,32}$'`),
    check(
      'users_phone_visibility_valid',
      sql`${t.phoneVisibility} IN ('everyone', 'nobody')`,
    ),
    check(
      'users_birthday_visibility_valid',
      sql`${t.birthdayVisibility} IN ('everyone', 'nobody')`,
    ),
    // day and month come together (both set or both NULL), and a year
    // only with them. Whether the day exists in that month (no Feb 30)
    // is checked by the API
    check(
      'users_birthday_parts',
      sql`(${t.birthDay} IS NULL) = (${t.birthMonth} IS NULL) AND (${t.birthYear} IS NULL OR ${t.birthDay} IS NOT NULL)`,
    ),
    check('users_birth_day_range', sql`${t.birthDay} BETWEEN 1 AND 31`),
    check('users_birth_month_range', sql`${t.birthMonth} BETWEEN 1 AND 12`),
    check('users_birth_year_range', sql`${t.birthYear} BETWEEN 1900 AND 2100`),
    check(
      'users_display_name_length',
      sql`char_length(${t.displayName}) BETWEEN 1 AND 64`,
    ),
  ],
);

// Row types inferred from the table: use these instead of writing interfaces by hand.
export type User = typeof users.$inferSelect; // what a SELECT returns
export type NewUser = typeof users.$inferInsert; // what an INSERT accepts

export const refreshTokens = authSchema.table(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('refresh_tokens_user_idx').on(t.userId)],
);

export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;

export const passwordResetCodes = authSchema.table(
  'password_reset_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('password_reset_codes_user_idx').on(t.userId)],
);

export type PasswordResetCode = typeof passwordResetCodes.$inferSelect;

export const emailVerifications = authSchema.table(
  'email_verifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('email_verifications_user_idx').on(t.userId)],
);

export type EmailVerification = typeof emailVerifications.$inferSelect;
export type NewEmailVerification = typeof emailVerifications.$inferInsert;
