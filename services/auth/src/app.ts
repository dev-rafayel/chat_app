import express  from 'express';

import cookieParser from 'cookie-parser';
import { notFoundHandler, errorHandler } from './middleware/errors.js';

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use(notFoundHandler);
  app.use(errorHandler);
  
  return app;
}