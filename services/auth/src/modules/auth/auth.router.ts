import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { registerUser } from './auth.service.js';
import { registerSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post('/register', validate(registerSchema), async (req, res) => {
  const user = await registerUser(req.body);
  res.status(201).json({ user });
});
