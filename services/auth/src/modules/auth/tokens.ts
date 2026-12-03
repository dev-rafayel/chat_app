import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { refreshTokens } from '../../db/schema.js';
import { db } from '../../db/client.js';
import { DAY_MS } from './constants.js';
import type { User } from '../../db/schema.js';

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user: { id: string; username: string }) {
  return jwt.sign(
    { sub: user.id, username: user.username },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    },
  );
}

export function generateRefreshToken() {
  const refreshToken = crypto.randomBytes(32).toString('base64url');
  const hash = hashToken(refreshToken);
  
  return { refreshToken, hash };
}

export async function issueTokens(user: User) {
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