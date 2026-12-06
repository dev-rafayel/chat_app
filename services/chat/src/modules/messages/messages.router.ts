import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { sendMessageRequestSchema } from './messages.schemas.js';
import { sendMessage } from './messages.service.js';

const messagesRouter = Router();

// POST /messages { toUserId, clientMsgId, body }
// 201 = saved now, 200 = a retry of an already saved message
messagesRouter.post(
  '/',
  authenticate,
  validate(sendMessageRequestSchema),
  async (req, res) => {
    const authorId = req.user!.userId;

    const { message, created } = await sendMessage(authorId, req.body);
    res.status(created ? 201 : 200).json({ message });
  },
);

export { messagesRouter };
