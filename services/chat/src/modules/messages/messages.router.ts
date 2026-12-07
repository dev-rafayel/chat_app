import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { getHistory } from './history.service.js';
import {
  historyRequestSchema,
  sendMessageRequestSchema,
} from './messages.schemas.js';
import { sendMessage } from './messages.service.js';
import type { ConversationParams, HistoryQuery } from './messages.types.js';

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

// mergeParams: read :conversationId from the mount path in app.ts
const conversationMessagesRouter = Router({ mergeParams: true });

// GET /conversations/:conversationId/messages?before=&limit=
conversationMessagesRouter.get(
  '/',
  authenticate,
  validate(historyRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { conversationId } = req.params as ConversationParams;
    const query = req.query as unknown as HistoryQuery; // parsed by validate()

    const page = await getHistory(userId, conversationId, query);
    res.json(page);
  },
);

export { messagesRouter, conversationMessagesRouter };
