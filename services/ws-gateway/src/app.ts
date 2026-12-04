import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { wsRouter } from './modules/ws/ws.router.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(wsRouter);

  return app;
}
