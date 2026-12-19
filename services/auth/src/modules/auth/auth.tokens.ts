import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { refreshTokens } from '../../db/schema.js';
import { db } from '../../db/client.js';
import { DAY_MS } from '../../constants.js';
import type { User } from '../../db/schema.js';

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateAccessToken(user: { id: string; username: string }) {
  return jwt.sign(
    { sub: user.id, username: user.username },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    },
  );
}

export function generateRefreshToken() {
  const hashedToken = crypto.randomBytes(32).toString('base64url');
  const hash = hashToken(hashedToken);
  
  return { hashedToken, hash };
}

// generates new access and refresh tokens
export async function issueTokens(user: User) {
  const { hashedToken, hash } = generateRefreshToken();
  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_EXPIRES_IN_DAYS * DAY_MS,
  );

  // insert hashed token into db
  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: hash,
    expiresAt,
  });

  const accessToken = generateAccessToken(user);
  return {
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    },
    accessToken,
    hashedToken,
  };
}