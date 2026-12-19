import { Router, type Response } from 'express';
import { AppError, validate } from '@chat/shared/http';
import {
  changePassword,
  deleteAccount,
  findUserByPhone,
  getUserById,
  updateMe,
  getUsersByIds,
  loginUser,
  refreshSession,
  registerUser,
} from './auth.service.js';
import {
  activateSchema,
  changePasswordSchema,
  deleteMeSchema,
  findByPhoneSchema,
  loginSchema,
  resendActivationSchema,
  updateMeSchema,
  registerSchema,
  requestPhoneCodeSchema,
  confirmPhoneSchema,
  usersByIdsSchema,
  type UsersByIdsQuery,
} from './auth.schemas.js';
import { DAY_MS } from './constants.js';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { logout } from './auth.service.js';
import { passwordResetRouter } from './password/password-reset.router.js';
import { avatarRouter } from './avatar/avatar.router.js';
import {
  confirmPhoneChange,
  requestPhoneCode,
} from './phone-change/phone-change.service.js';
import {
  activateAccount,
  resendActivation,
} from './activation/activation.service.js';
import { RESEND_ACTIVATION_MESSAGE } from './constants.js';

export const authRouter = Router();

// /auth/forgot-password and /auth/reset-password
authRouter.use(passwordResetRouter);

// PUT / DELETE /auth/me/avatar and GET /auth/avatars/<file>
authRouter.use(avatarRouter);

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

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserById(req.user!.userId);
  req.log.info({ userId: user.id }, 'me');
  res.json({ user });
});

// PATCH /auth/me { displayName?, showOnline?, username? }: only the
// fields sent change (welcome screen, Privacy, Account). A new phone number
// goes through POST /auth/me/phone/code + POST /auth/me/phone (emailed code)
authRouter.patch(
  '/me',
  authenticate,
  validate(updateMeSchema),
  async (req, res) => {
    const user = await updateMe(req.user!.userId, req.body);
    // which fields, not their values (no phone numbers in the log)
    req.log.info(
      { userId: user.id, fields: Object.keys(req.body) },
      'me updated',
    );
    res.json({ user });
  },
);

// DELETE /auth/me { currentPassword } -> 204. Soft delete: every session
// ends, including this one (the cookie is cleared too).
authRouter.delete(
  '/me',
  authenticate,
  validate(deleteMeSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    await deleteAccount(userId, req.body);
    req.log.info({ userId }, 'account deleted');
    res.clearCookie('refreshToken', { path: '/auth' });
    res.status(204).end();
  },
);

// POST /auth/me/phone/code { phone, country? } -> 200 { maskedEmail,
// resendAfterSeconds, expiresInSeconds }: phone is the NEW number; the code
// is emailed to you. 400 your own number, 409 someone else's, 429 too soon /
// too many today, 502 the email failed
authRouter.post(
  '/me/phone/code',
  authenticate,
  validate(requestPhoneCodeSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const result = await requestPhoneCode(userId, req.body.phone);
    req.log.info({ userId }, 'phone code sent'); // no number, no code
    res.json(result);
  },
);

// POST /auth/me/phone { code } -> 200 { user }: the emailed code saves the
// new number. 400 wrong / expired, 429 too many wrong guesses
authRouter.post(
  '/me/phone',
  authenticate,
  validate(confirmPhoneSchema),
  async (req, res) => {
    const user = await confirmPhoneChange(req.user!.userId, req.body.code);
    req.log.info({ userId: user.id }, 'phone changed');
    res.json({ user });
  },
);

// POST /auth/change-password { currentPassword, newPassword } -> 204.
// The refresh cookie (path /auth) comes along: that session stays logged in.
authRouter.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    await changePassword(userId, req.body, req.cookies.refreshToken);
    req.log.info({ userId }, 'password changed');
    res.status(204).end();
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

// POST /auth/users/find-by-phone { phone, country } -> { user } or 404.
// For the "New chat" panel: new people are found only by their exact number.
authRouter.post(
  '/users/find-by-phone',
  authenticate,
  validate(findByPhoneSchema),
  async (req, res) => {
    let user;
    try {
      user = await findUserByPhone(req.body.phone);
    } catch (err) {
      // no phone number in the log: only whether it was found
      if (err instanceof AppError && err.statusCode === 404) {
        req.log.info({ found: false }, 'phone lookup');
      }
      throw err;
    }

    req.log.info({ found: true, userId: user.id }, 'phone lookup');
    res.json({ user });
  },
);
