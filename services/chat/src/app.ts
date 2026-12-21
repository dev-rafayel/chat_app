import express from 'express';
import {
  createErrorHandler,
  createRequestLogger,
  notFoundHandler,
} from '@chat/shared/http';
import { logger } from './utils/logger.js';
import { conversationRouter } from './modules/conversations/conversations.router.js';
import { groupsRouter } from './modules/groups/groups.router.js';
import { privacyRouter } from './modules/privacy/privacy.router.js';
import {
  conversationMessagesRouter,
  messagesRouter,
} from './modules/messages/messages.router.js';
import { favoritesRouter } from './modules/favorites/favorites.router.js';
import { blocksRouter } from './modules/blocks/blocks.router.js';
import { groupPhotoStore } from './modules/groups/group-photo.service.js';
import {
  conversationPinsRouter,
  messagePinsRouter,
} from './modules/pins/pins.router.js';

export function createApp() {
  const app = express();
  app.use(createRequestLogger(logger)); // first: logs every request
  app.use(express.json());

  // quick "is it alive?" check, no auth needed
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'chat' });
  });

  // GET /conversations/photos/<file>: group photos, no token (an <img>
  // can't send one). Before the routers, so "photos" isn't taken for an id
  app.use('/conversations/photos', groupPhotoStore.serve);

  // before /conversations, so it matches first
  app.use(
    '/conversations/:conversationId/messages',
    conversationMessagesRouter,
  );
  app.use('/conversations/:conversationId/pins', conversationPinsRouter);
  app.use('/conversations', conversationRouter);
  app.use('/conversations', groupsRouter);
  app.use('/messages', messagesRouter);
  app.use('/messages', messagePinsRouter); // PUT/DELETE /messages/:id/pin
  app.use('/favorites', favoritesRouter);
  app.use('/blocks', blocksRouter);
  app.use('/privacy', privacyRouter);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
