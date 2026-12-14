import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { favoriteUserSchema } from './favorites.schemas.js';
import {
  addFavorite,
  listFavorites,
  removeFavorite,
} from './favorites.service.js';

const favoritesRouter = Router();

// my favorites: { userIds: [...] }
favoritesRouter.get('/', authenticate, async (req, res) => {
  const myId = req.user!.userId;
  const userIds = await listFavorites(myId);
  res.json({ userIds });
});

// PUT: the same request twice gives the same result (no duplicates)
favoritesRouter.put(
  '/:userId',
  authenticate,
  validate(favoriteUserSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const userId = req.params.userId as string;
    await addFavorite(myId, userId);
    req.log.info({ userId: myId, favoriteUserId: userId }, 'favorite added');
    res.status(204).end();
  },
);

favoritesRouter.delete(
  '/:userId',
  authenticate,
  validate(favoriteUserSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const userId = req.params.userId as string;
    await removeFavorite(myId, userId);
    req.log.info({ userId: myId, favoriteUserId: userId }, 'favorite removed');
    res.status(204).end();
  },
);

export { favoritesRouter };
