import { Router } from 'express';
import { AppError, validate } from '@chat/shared/http';
import {
  loginUser,
  logout,
  refreshSession,
  registerUser,
} from './auth.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import { setRefreshCookie } from './auth.cookie.js';
import { activationRouter } from '../activation/activation.router.js';
import { passwordRouter } from '../password/password.router.js';
import { usersRouter } from '../users/users.router.js';
import { phoneRouter } from '../phone/phone.router.js';
import { avatarRouter } from '../avatar/avatar.router.js';

// Everything is under /auth. This file: register, login, refresh, logout
export const authRouter = Router();

// POST /auth/activate and /auth/resend-activation
authRouter.use(activationRouter);
// /auth/forgot-password, /auth/reset-password and /auth/change-password
authRouter.use(passwordRouter);
// GET / PATCH /auth/me, /auth/users/by-ids and /auth/users/find-by-phone
authRouter.use(usersRouter);
// POST /auth/me/phone/code and /auth/me/phone
authRouter.use(phoneRouter);
// PUT / DELETE /auth/me/avatar and GET /auth/avatars/<file>
authRouter.use(avatarRouter);

// 201: the account exists but isn't activated. No tokens: the user signs in
// by opening the link we emailed (POST /auth/activate, step 3).
authRouter.post('/register', validate(registerSchema), async (req, res) => {
  const user = await registerUser(req.body);
  req.log.info(
    { userId: user.id, username: user.username },
    'registered, activation email sent',
  );
  res.status(201).json({ user, activationRequired: true });
});

authRouter.post('/login', validate(loginSchema), async (req, res) => {
  const { username } = req.body; // never log the password
  let session;
  try {
    session = await loginUser(req.body);
  } catch (err) {
    // many of these in a row for one username = someone guessing passwords
    if (err instanceof AppError && err.statusCode === 401) {
      req.log.warn({ username }, 'login failed');
    }
    // right password, account not activated yet
    if (err instanceof AppError && err.statusCode === 403) {
      req.log.info({ username }, 'login blocked: not activated');
    }
    throw err;
  }

  const { user, accessToken, hashedToken } = session;
  req.log.info({ userId: user.id, username: user.username }, 'login');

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

  const userId = rawToken ? await logout(rawToken) : null;
  // null: no cookie, or a session that had already ended (still a 204)
  req.log.info({ userId }, 'logout');

  res.clearCookie('refreshToken', { path: '/auth' });
  res.status(204).end();
});
