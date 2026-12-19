import { Router } from 'express';
import { AppError, validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import {
  deleteMeSchema,
  findByPhoneSchema,
  updateMeSchema,
  usersByIdsSchema,
  type UsersByIdsQuery,
} from './users.schemas.js';
import {
  deleteAccount,
  findUserByPhone,
  getUserById,
  getUsersByIds,
  updateMe,
} from './users.service.js';

export const usersRouter = Router();

usersRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserById(req.user!.userId);
  req.log.info({ userId: user.id }, 'me');
  res.json({ user });
});

// PATCH /auth/me { displayName?, showOnline?, username? }: only the
// fields sent change (welcome screen, Privacy, Account). A new phone number
// goes through POST /auth/me/phone/code + POST /auth/me/phone (emailed code)
usersRouter.patch(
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
usersRouter.delete(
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

usersRouter.get(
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
usersRouter.post(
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
