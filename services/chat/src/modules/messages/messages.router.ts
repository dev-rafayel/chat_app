import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { deleteMessage } from './delete.service.js';
import { editMessage } from './edit.service.js';
import { getHistory } from './history.service.js';
import {
  editMessageRequestSchema,
  deleteMessageRequestSchema,
  historyRequestSchema,
  sendMessageRequestSchema,
} from './messages.schemas.js';
import { sendMessage } from './messages.service.js';
import type {
  ConversationParams,
  HistoryQuery,
  MessageParams,
} from './messages.types.js';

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

// PATCH /messages/:messageId { body }: only the author can edit (else 404)
messagesRouter.patch(
  '/:messageId',
  authenticate,
  validate(editMessageRequestSchema),
  async (req, res) => {
    const authorId = req.user!.userId;
    const { messageId } = req.params as MessageParams;

    const message = await editMessage(authorId, messageId, req.body);
    res.json({ message });
  },
);

// DELETE /messages/:messageId: only the author can delete (else 404)
messagesRouter.delete(
  '/:messageId',
  authenticate,
  validate(deleteMessageRequestSchema),
  async (req, res) => {
    const authorId = req.user!.userId;
    const { messageId } = req.params as MessageParams;

    await deleteMessage(authorId, messageId);
    res.status(204).end(); // done, nothing to send back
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
