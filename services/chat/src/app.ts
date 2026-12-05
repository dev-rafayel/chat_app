import express from 'express';
import { errorHandler, notFoundHandler } from '@chat/shared/http';

export function createApp() {
  const app = express();
  app.use(express.json());

  // quick "is it alive?" check, no auth needed
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'chat' });
  });

  // step 3: app.use('/conversations', conversationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
