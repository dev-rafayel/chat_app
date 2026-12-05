import express from 'express';
import { errorHandler, notFoundHandler } from '@chat/shared/http';
import { conversationRouter } from './modules/conversations/conversations.router.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  // quick "is it alive?" check, no auth needed
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'chat' });
  });


  app.use('/conversations', conversationRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
