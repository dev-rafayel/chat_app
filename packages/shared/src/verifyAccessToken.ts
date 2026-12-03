import jwt from 'jsonwebtoken';
import type { AccessTokenPayload } from './types.js';

export function verifyAccessToken(
  token: string,
  secret: string,
): AccessTokenPayload {
  const payload = jwt.verify(token, secret, {
    algorithms: ['HS256'],
  });

  if (
    typeof payload === 'string' ||
    !payload.sub ||
    typeof payload.username !== 'string'
  ) {
    throw new Error('Invalid token payload');
  }

  return { userId: payload.sub, username: payload.username };
}
