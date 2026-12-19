import { Router } from 'express';
import { authenticate } from '../../../middleware/authenticate.js';
import { avatarStore, removeAvatar, setAvatar } from './avatar.service.js';

export const avatarRouter = Router();

// PUT /auth/me/avatar, body = the image bytes (Content-Type image/jpeg,
// png or webp) -> 200 { user }. 413 over 2 MB, 415 not a real image
avatarRouter.put(
  '/me/avatar',
  authenticate,
  avatarStore.readBody,
  async (req, res) => {
    const user = await setAvatar(req.user!.userId, req.body);
    req.log.info({ userId: user.id }, 'avatar changed');
    res.json({ user });
  },
);

// DELETE /auth/me/avatar -> 200 { user }: back to the letter circle
avatarRouter.delete('/me/avatar', authenticate, async (req, res) => {
  const user = await removeAvatar(req.user!.userId);
  req.log.info({ userId: user.id }, 'avatar removed');
  res.json({ user });
});

// GET /auth/avatars/<file>
avatarRouter.use('/avatars', avatarStore.serve);
