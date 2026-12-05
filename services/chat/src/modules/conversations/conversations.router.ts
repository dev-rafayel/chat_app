import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import {
  conversationWithUserSchema,
  createConversationSchema,
} from './conversations.schemas.js';
import {
  createConversation,
  listConversations,
  findConversationWith,
} from './conversations.service.js';

const conversationRouter = Router();

conversationRouter.post(
  '/',
  authenticate,
  validate(createConversationSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const otherId = req.body.userId;

    const { conversation, created } = await createConversation(myId, otherId);
    const statusCode = created ? 201 : 200;
    res.status(statusCode).json({ conversation });
  },
);

conversationRouter.get('/', authenticate, async (req, res) => {
  const myId = req.user!.userId;
  const conversations = await listConversations(myId);

  res.json({ conversations });
});

conversationRouter.get(
  '/with/:userId',
  authenticate,
  validate(conversationWithUserSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const otherId = req.params.userId as string;

    const conversation = await findConversationWith(myId, otherId);
    res.json({ conversation });
  },
);

export { conversationRouter };
