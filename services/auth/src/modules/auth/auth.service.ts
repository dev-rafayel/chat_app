import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { refreshTokens, users } from '../../db/schema.js';
import { AppError } from '@chat/shared/http';
import type {
  RegisterInput,
  LoginInput,
  UpdateMeInput,
  ChangePasswordInput,
  DeleteMeInput,
} from './auth.schemas.js';
import { hashToken } from './tokens.js';
import { hashPassword } from './password/utils.js';
import { and, eq, isNotNull, isNull, ne, sql, inArray } from 'drizzle-orm';
import { issueTokens } from './tokens.js';
import {
  ACCOUNT_NOT_ACTIVATED,
  ACCOUNT_NOT_ACTIVATED_CODE,
  DUPLICATE_MESSAGES,
  PHONE_NOT_FOUND,
  WRONG_CURRENT_PASSWORD,
  publicUserFields,
  searchUserFields,
} from './constants.js';
import { createActivationLink } from './activation/activation.service.js';
import { sendActivationEmail } from './password/email.js';
import { logger } from '../../utils/logger.js';
import { setShowOnline } from './privacy.js';
import { announceDeleted } from './deletedUsers.js';

// helper functions
// checks whether i am trying to insert already existed data
function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}

// a unique rule was broken (register, PATCH /me): 409 saying which one
function throwIfDuplicate(error: unknown): void {
  if (!isUniqueViolation(error)) return;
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
    throwIfDuplicate(error);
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

  // checked AFTER the password: otherwise anyone could find out which
  // usernames exist by trying them. The code lets the web app offer "resend".
  if (!user.emailVerifiedAt) {
    throw new AppError(ACCOUNT_NOT_ACTIVATED, 403, {
      code: ACCOUNT_NOT_ACTIVATED_CODE,
      email: user.email, // they proved the password: tell them where we sent it
    });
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

// Soft delete: the row stays (deleted_at set), so old messages keep an
// author; login, search and /me skip it, and the username, email and phone
// are free again (the unique indexes only count users not deleted).
// Every session ends, then chat and the gateways are told.
export async function deleteAccount(userId: string, input: DeleteMeInput) {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError(WRONG_CURRENT_PASSWORD, 400);
  }

  await db.transaction(async (tx) => {
    const now = new Date();
    await tx
      .update(users)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(users.id, userId));
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(
        and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
      );
  });

  // after the commit. If Redis fails the account is still deleted; the
  // startup sync puts it in the set (chat then leaves the groups)
  await announceDeleted(userId).catch((err) =>
    logger.error({ err, userId }, 'deleted user announce failed'),
  );
}

// Logged in: the current password proves it's really them (not someone at
// an unlocked computer). Every OTHER session is logged out; this one stays.
// currentRawToken: this browser's refresh cookie (undefined = log out all).
export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  currentRawToken: string | undefined,
) {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError(WRONG_CURRENT_PASSWORD, 400);
  }

  const passwordHash = await hashPassword(input.newPassword);
  const currentHash = currentRawToken ? hashToken(currentRawToken) : null;

  // both or neither: a new password with old sessions still open is unsafe
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt),
          currentHash ? ne(refreshTokens.tokenHash, currentHash) : undefined,
        ),
      );
  });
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
// PATCH /auth/me: changes your own profile (display name, privacy)
export async function updateMe(userId: string, input: UpdateMeInput) {
  let user;
  try {
    [user] = await db
      .update(users)
      // undefined fields are left out of the UPDATE (drizzle skips them)
      .set({
        displayName: input.displayName,
        showOnline: input.showOnline,
        username: input.username,
        phone: input.phone, // already E.164 (auth.schemas.ts)
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .returning(publicUserFields);
  } catch (error) {
    // someone else has that username / phone: 409 with the register message
    throwIfDuplicate(error);
    throw error;
  }

  if (!user) {
    throw new AppError('User not found', 404);
  }
  // after the DB: if Redis fails, the request fails (500) and the client
  // can retry; the DB already has the new value, so a retry converges
  if (input.showOnline !== undefined) {
    await setShowOnline(userId, input.showOnline);
  }
  return user;
}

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

// POST /auth/users/find-by-phone: the one user with exactly this number
// (already E.164). Exact match only: a "starts with" search would let anyone
// list every user of a country code. Unactivated accounts are never found:
// they may hold a number that isn't theirs. Your own number IS found: the
// web app compares the id and shows "That's you".
export async function findUserByPhone(phone: string) {
  const [user] = await db
    .select(searchUserFields)
    .from(users)
    .where(
      and(
        eq(users.phone, phone),
        isNull(users.deletedAt),
        isNotNull(users.emailVerifiedAt),
      ),
    );

  if (!user) {
    throw new AppError(PHONE_NOT_FOUND, 404);
  }
  return user;
}

// Deleted users are included, but only as { id, deleted: true } and empty
// fields: chats and messages still point at them, and the app shows
// "Deleted account" instead of a name that's gone.
export async function getUsersByIds(ids: string[]) {
  const rows = await db
    .select({ ...searchUserFields, deletedAt: users.deletedAt })
    .from(users)
    .where(inArray(users.id, ids));

  return rows.map(({ deletedAt, ...user }) =>
    deletedAt
      ? {
          id: user.id,
          username: '',
          displayName: null,
          avatarUrl: null,
          deleted: true,
        }
      : { ...user, deleted: false },
  );
}
