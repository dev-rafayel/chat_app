import { verifyAccessToken } from '@chat/shared';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import type { AccessTokenPayload } from '@chat/shared';
import { AppError } from '../utils/AppError.js';

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return next(new AppError('Missing access token', 401));
  }

  const token = header.slice('Bearer '.length);
  try {
    req.user = verifyAccessToken(token, env.JWT_ACCESS_SECRET);
  } catch (err) {
    return next(new AppError('Invalid or expired access token', 401));
  }

  next();
}
