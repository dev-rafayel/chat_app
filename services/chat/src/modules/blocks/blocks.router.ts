import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { blockUserSchema } from './blocks.schemas.js';
import { blockUser, listBlocks, unblockUser } from './blocks.service.js';

const blocksRouter = Router();

// people I blocked: { userIds: [...] }
blocksRouter.get('/', authenticate, async (req, res) => {
  const userIds = await listBlocks(req.user!.userId);
  res.json({ userIds });
});

// PUT: the same request twice gives the same result
blocksRouter.put(
  '/:userId',
  authenticate,
  validate(blockUserSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const userId = req.params.userId as string;
    await blockUser(myId, userId);
    req.log.info({ userId: myId, blockedUserId: userId }, 'user blocked');
    res.status(204).end();
  },
);

blocksRouter.delete(
  '/:userId',
  authenticate,
  validate(blockUserSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const userId = req.params.userId as string;
    await unblockUser(myId, userId);
    req.log.info({ userId: myId, blockedUserId: userId }, 'user unblocked');
    res.status(204).end();
  },
);

export { blocksRouter };
