import { Router, type Response } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  getUserById,
  loginUser,
  refreshSession,
  registerUser,
} from './auth.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import { DAY_MS } from './constants.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { authenticate } from '../../middleware/authenticate.js';

export const authRouter = Router();

// helper function
function setRefreshCookie(res: Response, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    sameSite: 'strict',
    path: '/auth',
    maxAge: env.REFRESH_TOKEN_EXPIRES_IN_DAYS * DAY_MS,
  });
}

authRouter.post('/register', validate(registerSchema), async (req, res) => {
  const user = await registerUser(req.body);
  res.status(201).json({ user });
});

authRouter.post('/login', validate(loginSchema), async (req, res) => {
  const { user, accessToken, refreshToken } = await loginUser(req.body);

  setRefreshCookie(res, refreshToken);
  res.json({ user, accessToken });
});

authRouter.post('/refresh', async (req, res) => {
  const rawToken = req.cookies.refreshToken;
  if (!rawToken) {
    throw new AppError('No refresh token', 401);
  }

  const { user, accessToken, refreshToken } = await refreshSession(rawToken);

  setRefreshCookie(res, refreshToken);
  res.json({ user, accessToken });
});

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserById(req.user!.userId);
  res.json({ user });
});