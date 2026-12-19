import { db } from '../../db/client.js';
import { publicUserFields } from '../../constants.js';
import { users } from '../../db/schema.js';
import { and, eq, isNull, sql, isNotNull, inArray } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import type { UpdateMeInput } from './users.schemas.js';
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
export async function getUsersByIds(ids: string[]) {
  return db
    .select(searchUserFields)
    .from(users)
    .where(and(inArray(users.id, ids), isNull(users.deletedAt)));
}
