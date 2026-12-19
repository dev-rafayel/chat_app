import { createPublisher } from '@chat/shared/server';
import { redis } from './redis.js';
import { logger } from './logger.js';

// Hands events to the ws-gateways, which send them to the user's tabs
export const { publishToUser, publishToUserSafe } = createPublisher(
  redis,
  logger,
);
