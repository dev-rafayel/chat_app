import { Router } from 'express';
import { z } from 'zod';
import { ulidSchema, uuidSchema } from '@chat/shared';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { listPins, pinMessage, unpinMessage } from './pins.service.js';

const messageParams = z.object({ params: z.object({ messageId: ulidSchema }) });
const conversationParams = z.object({
  params: z.object({ conversationId: uuidSchema }),
});

// mounted at /messages (next to messagesRouter)
const messagePinsRouter = Router();

// PUT /messages/:messageId/pin -> 200 { pin }. Any member, any text
// message of their chat (404 otherwise). Again: the same pin, no new line
messagePinsRouter.put(
  '/:messageId/pin',
  authenticate,
  validate(messageParams),
  async (req, res) => {
    const userId = req.user!.userId;
    const { messageId } = req.params as { messageId: string };

    const pin = await pinMessage(userId, messageId);
    req.log.info({ messageId, userId }, 'message pinned');
    res.json({ pin });
  },
);

// DELETE /messages/:messageId/pin -> 204. Any member; 404 if not pinned
messagePinsRouter.delete(
  '/:messageId/pin',
  authenticate,
  validate(messageParams),
  async (req, res) => {
    const userId = req.user!.userId;
    const { messageId } = req.params as { messageId: string };

    const conversationId = await unpinMessage(userId, messageId);
    req.log.info({ messageId, conversationId, userId }, 'message unpinned');
    res.status(204).end();
  },
);

// mounted at /conversations/:conversationId/pins (mergeParams: reads
// :conversationId from that path)
const conversationPinsRouter = Router({ mergeParams: true });

// GET /conversations/:conversationId/pins -> { pins }, newest pin first
conversationPinsRouter.get(
  '/',
  authenticate,
  validate(conversationParams),
  async (req, res) => {
    const userId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    const pins = await listPins(userId, conversationId);
    req.log.debug({ conversationId, count: pins.length }, 'pins loaded');
    res.json({ pins });
  },
);

export { messagePinsRouter, conversationPinsRouter };
