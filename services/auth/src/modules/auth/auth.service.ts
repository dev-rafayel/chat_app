import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { refreshTokens, users } from '../../db/schema.js';
import { AppError } from '@chat/shared/http';
import type { RegisterInput, LoginInput } from './auth.schemas.js';
import { hashToken } from './tokens.js';
import { and, eq, ilike, isNull, ne, sql, inArray } from 'drizzle-orm';
import { issueTokens } from './tokens.js';
import { publicUserFields, searchUserFields } from './constants.js';
import { createActivationLink } from './activation/activation.service.js';
import { sendActivationEmail } from './password/email.js';
import { logger } from '../../utils/logger.js';

// helper functions
// checks whether i am trying to insert already existed data
function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}

// escapes LIKE/ILIKE wildcards so user input is matched literally
// (backslash is Postgres's default LIKE escape character)
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

// which unique rule a duplicate broke (the index name says it) -> the message
const DUPLICATE_MESSAGES: Record<string, string> = {
  users_email_lower_idx: 'Email already registered',
  users_phone_idx: 'Phone number already registered',
  users_username_lower_idx: 'Username already taken',
};

// Creates the account NOT activated, and emails an activation link.
// No tokens are issued: the user signs in by opening the link.
export async function registerUser(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  let user;
  let link: string;
  try {
    // user + token together: never a user without a way to activate
    ({ user, link } = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          username: input.username,
          displayName: input.displayName,
          email: input.email,
          phone: input.phone, // already E.164 (auth.schemas.ts)
          passwordHash,
          // emailVerifiedAt stays NULL until the link is opened
        })
        .returning(publicUserFields);

      const link = await createActivationLink(tx, user!.id);
      return { user: user!, link };
    }));
  } catch (error) {
    if (isUniqueViolation(error)) {
      const err = error as {
        constraint?: string;
        cause?: { constraint?: string };
      };
      const constraint = err.constraint ?? err.cause?.constraint ?? '';
      throw new AppError(
        DUPLICATE_MESSAGES[constraint] ?? 'Account already exists',
        409,
      );
    }
    throw error;
  }

  // after the commit: an email must never point at a rolled-back account
  try {
    await sendActivationEmail(user.email, link);
  } catch (err) {
    // the user never got the link: remove the account (its token goes with
    // it, cascade), so registering again with the same details works
    logger.error({ err, userId: user.id }, 'activation email failed');
    await db.delete(users).where(eq(users.id, user.id));
    throw new AppError(
      'Could not send the activation email, try again later',
      502,
    );
  }

  return user;
}

export async function loginUser(input: LoginInput) {
  // find and returns user from db
  const user = await db.query.users.findFirst({
    where: {
      RAW: (t) =>
        sql`lower(${t.username}) = lower(${input.username}) AND ${t.deletedAt} IS NULL`,
    },
  });

  const ok = user && (await bcrypt.compare(input.password, user.passwordHash));
  if (!ok) {
    throw new AppError('Invalid username or password', 401);
  }

  return issueTokens(user);
}

export async function refreshSession(rawToken: string) {
  const hashedToken = hashToken(rawToken);

  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, hashedToken));

  if (!row) {
    throw new AppError('Invalid refresh token', 401);
  }
  // if token is already revoked - revoke rest all active otkens
  if (row.revokedAt) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, row.userId),
          isNull(refreshTokens.revokedAt),
        ),
      );

    throw new AppError('Invalid refresh token', 401);
  }

  if (row.expiresAt < new Date()) {
    throw new AppError('Refresh token is expired', 401);
  }

  // rotation
  const [revoked] = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
    .returning({ id: refreshTokens.id });

  if (!revoked) {
    throw new AppError('Invalid refresh token', 401);
  }

  // find and return user from db
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, row.userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('Invalid refresh token', 401);
  }
  return issueTokens(user);
}

export async function getUserById(userId: string) {
  const [user] = await db
    .select(publicUserFields)
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
}

// returns whose session ended, or null if the token was unknown or already revoked
export async function logout(rawToken: string): Promise<string | null> {
  const hashedToken = hashToken(rawToken);

  const [row] = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(refreshTokens.tokenHash, hashedToken),
        isNull(refreshTokens.revokedAt),
      ),
    )
    .returning({ userId: refreshTokens.userId });

  return row?.userId ?? null;
}

// returns the active user with this email, or undefined
export async function getUserByEmail(email: string) {
  const [user] = await db
    .select(publicUserFields)
    .from(users)
    .where(
      and(
        sql`lower(${users.email}) = lower(${email})`,
        isNull(users.deletedAt),
      ),
    );

  return user;
}

// Users whose username STARTS WITH `search` (case-insensitive), A→Z, max 20.
// Excludes yourself and deleted accounts; never returns email.
export async function searchUsers(myId: string, search: string) {
  const found = await db
    .select(searchUserFields)
    .from(users)
    .where(
      and(
        ilike(users.username, `${escapeLike(search)}%`),
        ne(users.id, myId), // not equal to myself
        isNull(users.deletedAt),
      ),
    )
    .orderBy(users.username)
    .limit(20);

  return found;
}

export async function getUsersByIds(ids: string[]) {
  return db
    .select(searchUserFields)
    .from(users)
    .where(and(inArray(users.id, ids), isNull(users.deletedAt)));
}
