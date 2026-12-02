import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { refreshTokens } from '../../db/schema.js';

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
