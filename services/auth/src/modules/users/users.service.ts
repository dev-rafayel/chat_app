import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { publicUserFields, WRONG_CURRENT_PASSWORD } from '../../constants.js';
import { refreshTokens, users } from '../../db/schema.js';
import { and, eq, isNull, sql, isNotNull, inArray } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import type { DeleteMeInput, UpdateMeInput } from './users.schemas.js';
import { logger } from '../../utils/logger.js';
import { announceDeleted } from './deleted-users.service.js';
import { throwIfDuplicate } from '../../utils/duplicates.js';
import { setShowOnline } from '../privacy/privacy.service.js';
import { searchUserFields, PHONE_NOT_FOUND } from './users.constants.js';

// Users: your own profile, and looking other people up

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
        phoneVisibility: input.phoneVisibility,
        ...birthdayColumns(input.birthday),
        birthdayVisibility: input.birthdayVisibility,
        username: input.username,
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
// PATCH's { day, month, year? } as the three columns. undefined: not sent,
// leave them; null: remove the birthday (all three NULL)
function birthdayColumns(birthday: UpdateMeInput['birthday']) {
  if (birthday === undefined) return {};
  return {
    birthDay: birthday?.day ?? null,
    birthMonth: birthday?.month ?? null,
    birthYear: birthday?.year ?? null,
  };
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
// Logged in, before a big change (new password, deleting the account): the
// current password proves it's really them, not someone at an unlocked
// computer. 400 when it's wrong
export async function assertCurrentPassword(userId: string, password: string) {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(WRONG_CURRENT_PASSWORD, 400);
  }
}

// Deleted users are included, but only as { id, deleted: true } and empty
// fields: chats and messages still point at them, and the app shows
// "Deleted account" instead of a name that's gone.
// phone and birthday: only for people whose Privacy setting for it is
// 'everyone', else null
export async function getUsersByIds(ids: string[]) {
  const rows = await db
    .select({
      ...searchUserFields,
      phone: users.phone,
      phoneVisibility: users.phoneVisibility,
      birthDay: users.birthDay,
      birthMonth: users.birthMonth,
      birthYear: users.birthYear,
      birthdayVisibility: users.birthdayVisibility,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(inArray(users.id, ids));

  return rows.map(
    ({
      deletedAt,
      phone,
      phoneVisibility,
      birthDay,
      birthMonth,
      birthYear,
      birthdayVisibility,
      ...user
    }) => {
      const showBirthday = birthdayVisibility === 'everyone';
      return deletedAt
        ? {
            id: user.id,
            username: '',
            displayName: null,
            avatarUrl: null,
            phone: null,
            birthDay: null,
            birthMonth: null,
            birthYear: null,
            deleted: true,
          }
        : {
            ...user,
            phone: phoneVisibility === 'everyone' ? phone : null,
            birthDay: showBirthday ? birthDay : null,
            birthMonth: showBirthday ? birthMonth : null,
            birthYear: showBirthday ? birthYear : null,
            deleted: false,
          };
    },
  );
}

// Soft delete: the row stays (deleted_at set), so old messages keep an
// author; login, search and /me skip it, and the username, email and phone
// are free again (the unique indexes only count users not deleted).
// Every session ends, then chat and the gateways are told.
export async function deleteAccount(userId: string, input: DeleteMeInput) {
  await assertCurrentPassword(userId, input.currentPassword);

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
