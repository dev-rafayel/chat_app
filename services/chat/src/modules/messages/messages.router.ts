import { searchMessages } from './search.service.js';
import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { deleteMessage } from './delete.service.js';
import { hideMessage } from './hide.service.js';
import { editMessage } from './edit.service.js';
import { getHistory } from './history.service.js';
import { removeReaction, setReaction } from './reaction.service.js';
import {
  editMessageRequestSchema,
  deleteMessageRequestSchema,
  historyRequestSchema,
  searchRequestSchema,
  removeReactionRequestSchema,
  sendMessageRequestSchema,
  setReactionRequestSchema,
} from './messages.schemas.js';
import { sendMessage } from './messages.service.js';
import type {
  ConversationParams,
  DeleteQuery,
  HistoryQuery,
  SearchQuery,
  MessageParams,
} from './messages.types.js';

const messagesRouter = Router();

// POST /messages { toUserId | conversationId, clientMsgId, body }
// 201 = saved now, 200 = a retry of an already saved message
messagesRouter.post(
  '/',
  authenticate,
  validate(sendMessageRequestSchema),
  async (req, res) => {
    const authorId = req.user!.userId;

    const { message, created } = await sendMessage(authorId, req.body);
    // ids only, never the text: message bodies are private
    req.log.info(
      {
        messageId: message.id,
        conversationId: message.conversationId,
        authorId,
        toUserId: req.body.toUserId,
      },
      // a retry returns the saved message and announces nothing again
      created ? 'message sent' : 'message send retried (already saved)',
    );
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
    req.log.info(
      { messageId, conversationId: message.conversationId, authorId },
      'message edited',
    );
    res.json({ message });
  },
);

// DELETE /messages/:messageId?for=everyone (default): only the author can
// (else 404). ?for=me: hidden only for you, any message in your chat
messagesRouter.delete(
  '/:messageId',
  authenticate,
  validate(deleteMessageRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { messageId } = req.params as MessageParams;
    const { for: scope } = req.query as unknown as DeleteQuery; // parsed by validate()

    if (scope === 'me') {
      await hideMessage(userId, messageId);
      req.log.info({ messageId, userId }, 'message hidden for user');
    } else {
      await deleteMessage(userId, messageId);
      req.log.info({ messageId, authorId: userId }, 'message deleted');
    }
    res.status(204).end(); // done, nothing to send back
  },
);

// set or replace yours
messagesRouter.put(
  '/:messageId/reaction',
  authenticate,
  validate(setReactionRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { messageId } = req.params as MessageParams;

    const { conversationId, reactions, changed } = await setReaction(
      userId,
      messageId,
      req.body.emoji,
    );
    req.log.info(
      { messageId, conversationId, userId, changed },
      'reaction set',
    );
    res.json({ reactions });
  },
);

// DELETE /messages/:messageId/reaction: remove yours
messagesRouter.delete(
  '/:messageId/reaction',
  authenticate,
  validate(removeReactionRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { messageId } = req.params as MessageParams;

    const { conversationId, reactions, changed } = await removeReaction(
      userId,
      messageId,
    );
    req.log.info(
      { messageId, conversationId, userId, changed },
      'reaction removed',
    );
    res.json({ reactions });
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
    // debug: happens on every chat open and scroll-up
    req.log.debug(
      {
        conversationId,
        userId,
        before: query.before,
        count: page.messages.length,
        hasMore: page.nextCursor !== null,
      },
      'history loaded',
    );
    res.json(page);
  },
);

// GET /conversations/:conversationId/messages/search?q= -> 200
// { matches, more }. 404 not your chat
conversationMessagesRouter.get(
  '/search',
  authenticate,
  validate(searchRequestSchema),
  async (req, res) => {
    const userId = req.user!.userId;
    const { conversationId } = req.params as ConversationParams;
    const query = req.query as unknown as SearchQuery;

    const result = await searchMessages(userId, conversationId, query);
    // the length, never the text: it's what someone looked for
    req.log.info(
      {
        conversationId,
        userId,
        queryLength: query.q.length,
        count: result.matches.length,
      },
      'messages searched',
    );
    res.json(result);
  },
);

export { messagesRouter, conversationMessagesRouter };
