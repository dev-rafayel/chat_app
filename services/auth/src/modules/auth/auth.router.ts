import { Router, type Response } from 'express';
import { AppError, validate } from '@chat/shared/http';
import {
  getUserById,
  updateMe,
  getUsersByIds,
  loginUser,
  refreshSession,
  registerUser,
  searchUsers,
} from './auth.service.js';
import {
  activateSchema,
  loginSchema,
  resendActivationSchema,
  updateMeSchema,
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
import {
  activateAccount,
  resendActivation,
} from './activation/activation.service.js';
import { RESEND_ACTIVATION_MESSAGE } from './constants.js';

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

// POST /auth/activate { token }: sent by the web app's /activate page (the
// emailed link). Activates the account AND signs in, the same answer as login.
authRouter.post('/activate', validate(activateSchema), async (req, res) => {
  const { user, accessToken, hashedToken } = await activateAccount(
    req.body.token,
  );
  req.log.info(
    { userId: user.id, username: user.username },
    'account activated',
  );

  setRefreshCookie(res, hashedToken);
  res.json({ user, accessToken });
});

// POST /auth/resend-activation { email }: always the same 200, whether the
// email exists or not, so it can't be used to find out who is registered
authRouter.post(
  '/resend-activation',
  validate(resendActivationSchema),
  async (req, res) => {
    await resendActivation(req.body.email);
    res.json({ message: RESEND_ACTIVATION_MESSAGE });
  },
);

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

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserById(req.user!.userId);
  req.log.info({ userId: user.id }, 'me');
  res.json({ user });
});

// PATCH /auth/me { displayName }: e.g. the name chosen on the welcome screen
authRouter.patch(
  '/me',
  authenticate,
  validate(updateMeSchema),
  async (req, res) => {
    const user = await updateMe(req.user!.userId, req.body);
    req.log.info({ userId: user.id }, 'display name set');
    res.json({ user });
  },
);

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
