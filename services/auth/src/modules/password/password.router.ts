import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import {
  changePasswordSchema,
  requestResetSchema,
  resetPasswordSchema,
  verifyCodeSchema,
} from './password.schemas.js';
import {
  changePassword,
  requestPasswordResetCode,
  resetPasswordWithCode,
  verifyResetCode,
} from './password.service.js';

export const passwordRouter = Router();

// POST /auth/forgot-password  { email }
passwordRouter.post(
  '/forgot-password',
  validate(requestResetSchema),
  async (req, res) => {
    res.json(await requestPasswordResetCode(req.body.email));
  },
);

// POST /auth/verify-reset-code  { email, code }
passwordRouter.post(
  '/verify-reset-code',
  validate(verifyCodeSchema),
  async (req, res) => {
    res.json(await verifyResetCode(req.body.email, req.body.code));
  },
);

// POST /auth/reset-password  { email, code, newPassword }
passwordRouter.post(
  '/reset-password',
  validate(resetPasswordSchema),
  async (req, res) => {
    res.json(await resetPasswordWithCode(req.body));
  },
);

// POST /auth/change-password { currentPassword, newPassword } -> 204.
// The refresh cookie (path /auth) comes along: that session stays logged in.
passwordRouter.post(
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
