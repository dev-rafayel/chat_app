import express  from 'express';
import cookieParser from 'cookie-parser';
import {
  createErrorHandler,
  createRequestLogger,
  notFoundHandler,
} from '@chat/shared/http';
import { logger } from './utils/logger.js';
import { authRouter } from './modules/auth/auth.router.js';

export function createApp() {
  const app = express();
  app.use(createRequestLogger(logger)); // first: logs every request
  app.use(express.json());
  app.use(cookieParser());
  app.use('/auth', authRouter);
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  
  return app;
}
