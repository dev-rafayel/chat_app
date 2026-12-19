import cors from 'cors';
import express from 'express';
import {
  createErrorHandler,
  createRequestLogger,
  notFoundHandler,
} from '@chat/shared/http';
import { logger } from './utils/logger.js';
import { env } from './config/env.js';
import { wsRouter } from './modules/tickets/tickets.router.js';

export function createApp() {
  const app = express();
  // app.use(createRequestLogger(logger)); // first: logs every request
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(wsRouter);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
