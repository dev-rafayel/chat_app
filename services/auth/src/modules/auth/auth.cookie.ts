import type { Response } from 'express';
import { DAY_MS } from '../../constants.js';
import { env } from '../../config/env.js';

// The refresh token's cookie: httpOnly, and only sent to /auth
export function setRefreshCookie(res: Response, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    sameSite: 'strict',
    path: '/auth',
    maxAge: env.REFRESH_TOKEN_EXPIRES_IN_DAYS * DAY_MS,
  });
}
