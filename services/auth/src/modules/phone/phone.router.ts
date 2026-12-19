import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { confirmPhoneSchema, requestPhoneCodeSchema } from './phone.schemas.js';
import { confirmPhoneChange, requestPhoneCode } from './phone.service.js';

export const phoneRouter = Router();

// POST /auth/me/phone/code { phone, country? } -> 200 { maskedEmail,
// resendAfterSeconds, expiresInSeconds }: phone is the NEW number; the code
// is emailed to you. 400 your own number, 409 someone else's, 429 too soon /
// too many today, 502 the email failed
phoneRouter.post(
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
phoneRouter.post(
  '/me/phone',
  authenticate,
  validate(confirmPhoneSchema),
  async (req, res) => {
    const user = await confirmPhoneChange(req.user!.userId, req.body.code);
    req.log.info({ userId: user.id }, 'phone changed');
    res.json({ user });
  },
);
