import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

// Only used to PUBLISH events for the ws-gateways (see publishToUser).
// While Redis is unreachable, fail a command after one reconnect attempt
// instead of holding the HTTP request.
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });

redis.on('error', (err) => logger.error({ err }, 'redis error'));
