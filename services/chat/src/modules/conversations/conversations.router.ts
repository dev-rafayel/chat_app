import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { createConversationSchema } from './conversations.schemas.js';
import { createConversation } from './conversations.service.js';

const conversationRouter = Router();

conversationRouter.post('/', authenticate, validate(createConversationSchema), async (req, res) => {
  const myId = req.user!.userId;
  const otherId = req.body.userId;

  const { conversation, created } = await createConversation(myId, otherId);
  const statusCode = created ? 201 : 200;
  res.status(statusCode).json({ conversation });
});

export { conversationRouter };