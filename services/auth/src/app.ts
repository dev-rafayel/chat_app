import express  from 'express';
import cookieParser from 'cookie-parser';
import { notFoundHandler, errorHandler } from '@chat/shared/http';
import { authRouter } from './modules/auth/auth.router.js';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/auth', authRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
  
  return app;
}