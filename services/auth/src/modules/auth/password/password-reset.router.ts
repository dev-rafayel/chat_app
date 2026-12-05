import { Router } from 'express';
import { validate } from '../../../middleware/validate.js';
import {
  requestResetSchema,
  resetPasswordSchema,
} from './password-reset.schema.js';
import {
  requestPasswordResetCode,
  resetPasswordWithCode,
} from './password-reset.service.js';

export const passwordResetRouter = Router();

// POST /auth/forgot-password  { email }
passwordResetRouter.post(
  '/forgot-password',
  validate(requestResetSchema),
  async (req, res) => {
    res.json(await requestPasswordResetCode(req.body.email));
  },
);

// POST /auth/reset-password  { email, code, newPassword }
passwordResetRouter.post(
  '/reset-password',
  validate(resetPasswordSchema),
  async (req, res) => {
    res.json(await resetPasswordWithCode(req.body));
  },
);
