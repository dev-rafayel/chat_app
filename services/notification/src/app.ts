import express from 'express';
import {
  createErrorHandler,
  createRequestLogger,
  notFoundHandler,
} from '@chat/shared/http';
import { logger } from './utils/logger.js';
import { notificationsRouter } from './modules/notifications/notifications.router.js';

export function createApp() {
  const app = express();
  app.use(createRequestLogger(logger)); // first: logs every request
  app.use(express.json());

  app.use('/notifications', notificationsRouter);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
