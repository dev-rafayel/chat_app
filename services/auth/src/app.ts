import express  from 'express';
import cookieParser from 'cookie-parser';
import { authenticate } from './middleware/authenticate.js';
import { notFoundHandler, errorHandler } from './middleware/errors.js';
import { authRouter } from './modules/auth/auth.router.js';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  // app.use(authenticate());
  app.use('/auth', authRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);
  
  return app;
}