import { pino } from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  base: { service: 'ws-gateway' },
  level: env.LOG_LEVEL,
  transport:
    env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
});
