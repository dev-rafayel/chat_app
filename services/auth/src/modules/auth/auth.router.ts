import { Router, type Response } from 'express';
import { AppError, validate } from '@chat/shared/http';
import {
  getUserById,
  getUsersByIds,
  loginUser,
  refreshSession,
  registerUser,
  searchUsers,
} from './auth.service.js';
import {
  loginSchema,
  registerSchema,
  searchUsersSchema,
  usersByIdsSchema,
  type UsersByIdsQuery,
} from './auth.schemas.js';
import { DAY_MS } from './constants.js';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { logout } from './auth.service.js';
import { passwordResetRouter } from './password/password-reset.router.js';

export const authRouter = Router();

// /auth/forgot-password and /auth/reset-password
authRouter.use(passwordResetRouter);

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
  const { user, accessToken, hashedToken } = await loginUser(req.body);

  setRefreshCookie(res, hashedToken);
  res.json({ user, accessToken });
});

authRouter.post('/refresh', async (req, res) => {
  const rawToken = req.cookies.refreshToken;
  if (!rawToken) {
    throw new AppError('No refresh token', 401);
  }

  const { user, accessToken, hashedToken } = await refreshSession(rawToken);

  setRefreshCookie(res, hashedToken);
  res.json({ user, accessToken });
});

authRouter.post('/logout', async (req, res) => {
  const rawToken = req.cookies.refreshToken;

  if (rawToken) await logout(rawToken);

  res.clearCookie('refreshToken', { path: '/auth' });
  res.status(204).end();
});

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserById(req.user!.userId);
  res.json({ user });
});

// GET /auth/users?search=bo  (router is mounted at /auth already)
authRouter.get(
  '/users',
  authenticate,
  validate(searchUsersSchema),
  async (req, res) => {
    const search = req.query.search as string;

    const users = await searchUsers(req.user!.userId, search);
    res.json({ users });
  },
);

authRouter.get(
  '/users/by-ids',
  authenticate,
  validate(usersByIdsSchema),
  async (req, res) => {
    const { ids } = req.query as unknown as UsersByIdsQuery;

    const users = await getUsersByIds(ids);
    res.json({ users });
  },
);
