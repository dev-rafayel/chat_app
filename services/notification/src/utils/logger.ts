import { createLogger } from '@chat/shared/logger';
import { env } from '../config/env.js';

export const logger = createLogger('notification', {
  level: env.LOG_LEVEL,
  pretty: env.NODE_ENV === 'development',
  betterStack:
    env.BETTER_STACK_SOURCE_TOKEN && env.BETTER_STACK_INGESTING_HOST
      ? {
          sourceToken: env.BETTER_STACK_SOURCE_TOKEN,
          endpoint: `https://${env.BETTER_STACK_INGESTING_HOST}`,
        }
      : undefined,
});
