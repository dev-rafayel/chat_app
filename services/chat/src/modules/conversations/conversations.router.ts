import { Router } from 'express';
import { validate } from '@chat/shared/http';
import { authenticate } from '../../middleware/authenticate.js';
import { setMuted } from './mute.service.js';
import { setPinned } from './pin-chat.service.js';
import { deleteChat } from './delete-chat.service.js';
import {
  conversationWithUserSchema,
  createConversationSchema,
  markReadSchema,
  muteRequestSchema,
  pinChatRequestSchema,
  deleteChatSchema,
} from './conversations.schemas.js';
import {
  createConversation,
  listConversations,
  findConversationWith,
  markRead,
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

conversationRouter.post(
  '/:conversationId/read',
  authenticate,
  validate(markReadSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };
    const { messageId } = req.body;

    await markRead(myId, conversationId, messageId);
    req.log.info(
      { conversationId, userId: myId, messageId },
      'conversation read',
    );
    res.status(204).end();
  },
);

// PUT /conversations/:conversationId/mute { muted } -> 204. Only for you:
// no notifications from this chat while muted (@mentions still come).
// 404 if you're not in it
conversationRouter.put(
  '/:conversationId/mute',
  authenticate,
  validate(muteRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    await setMuted(myId, conversationId, req.body);
    req.log.info(
      { conversationId, userId: myId, muted: req.body.muted },
      'conversation mute set',
    );
    res.status(204).end();
  },
);

// PUT /conversations/:conversationId/pinned { pinned } -> 204. Only for
// you: the chat stays at the top of your list. 404 if it isn't in it
conversationRouter.put(
  '/:conversationId/pinned',
  authenticate,
  validate(pinChatRequestSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    await setPinned(myId, conversationId, req.body);
    req.log.info(
      { conversationId, userId: myId, pinned: req.body.pinned },
      'conversation pin set',
    );
    res.status(204).end();
  },
);

// DELETE /conversations/:conversationId -> 204. "Delete chat": direct chats,
// only for you (the other person keeps everything). 400 for a group (leave
// it instead), 404 if you're not in it
conversationRouter.delete(
  '/:conversationId',
  authenticate,
  validate(deleteChatSchema),
  async (req, res) => {
    const myId = req.user!.userId;
    const { conversationId } = req.params as { conversationId: string };

    await deleteChat(myId, conversationId);
    req.log.info({ conversationId, userId: myId }, 'chat deleted for user');
    res.status(204).end();
  },
);

export { conversationRouter };
