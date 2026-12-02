import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { refreshTokens, users } from '../../db/schema.js';
import { AppError } from '../../utils/AppError.js';
import type { RegisterInput, LoginInput } from './auth.schemas.js';
import { sql } from 'drizzle-orm';
import { generateRefreshToken, signAccessToken } from './tokens.js';
import { env } from '../../config/env.js';
import { DAY_MS } from './constants.js';

// checks whether i am trying to insert already existed data
function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}

export async function registerUser(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    const [user] = await db
      .insert(users)
      .values({
        username: input.username,
        displayName: input.displayName,
        passwordHash,
      })
      .returning({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
      });
    return user;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('Username already taken', 409);
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput) {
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

  const { refreshToken, hash } = generateRefreshToken();
  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_EXPIRES_IN_DAYS * DAY_MS,
  );

  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: hash,
    expiresAt,
  });

  const accessToken = signAccessToken(user);
  return {
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    },
    accessToken,
    refreshToken,
  };
}
