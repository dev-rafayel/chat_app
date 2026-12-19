import { Router } from 'express';
import { validate } from '@chat/shared/http';
import {
  activateSchema,
  resendActivationSchema,
} from './activation.schemas.js';
import { activateAccount, resendActivation } from './activation.service.js';
import { RESEND_ACTIVATION_MESSAGE } from './activation.constants.js';
import { setRefreshCookie } from '../auth/auth.cookie.js';

export const activationRouter = Router();

// POST /auth/activate { token }: sent by the web app's /activate page (the
// emailed link). Activates the account AND signs in, the same answer as login.
activationRouter.post(
  '/activate',
  validate(activateSchema),
  async (req, res) => {
    const { user, accessToken, hashedToken } = await activateAccount(
      req.body.token,
    );
    req.log.info(
      { userId: user.id, username: user.username },
      'account activated',
    );

    setRefreshCookie(res, hashedToken);
    res.json({ user, accessToken });
  },
);

// POST /auth/resend-activation { email }: always the same 200, whether the
// email exists or not, so it can't be used to find out who is registered
activationRouter.post(
  '/resend-activation',
  validate(resendActivationSchema),
  async (req, res) => {
    await resendActivation(req.body.email);
    res.json({ message: RESEND_ACTIVATION_MESSAGE });
  },
);
