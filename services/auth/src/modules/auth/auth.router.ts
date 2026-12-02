import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { loginUser, registerUser } from './auth.service.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import { DAY_MS } from './constants.js';
import { env } from '../../config/env.js';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), async (req, res) => {
  const user = await registerUser(req.body);
  res.status(201).json({ user });
});

authRouter.post('/login', validate(loginSchema), async (req, res) => {
  const { user, accessToken, refreshToken } = await loginUser(req.body);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/auth',
    maxAge: env.REFRESH_TOKEN_EXPIRES_IN_DAYS * DAY_MS,
  });

  res.json({ user, accessToken });
});
