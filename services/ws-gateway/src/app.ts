import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from '@chat/shared/http';
import { env } from './config/env.js';
import { wsRouter } from './modules/ws/ws.router.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(wsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
