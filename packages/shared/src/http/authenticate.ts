import type { RequestHandler } from 'express';
import type { AccessTokenPayload } from '../types.js';
import { verifyAccessToken } from '../verifyAccessToken.js';
import { AppError } from './AppError.js';

// adds req.user to Express' Request type in every service that imports this
declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

// A factory: each service passes its own secret from its own env.
//   const authenticate = createAuthenticate(env.JWT_ACCESS_SECRET);
//   router.get('/me', authenticate, handler);
export function createAuthenticate(secret: string): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return next(new AppError('Missing access token', 401));
    }

    const token = header.slice('Bearer '.length);
    try {
      req.user = verifyAccessToken(token, secret);
    } catch {
      return next(new AppError('Invalid or expired access token', 401));
    }

    next();
  };
}
