import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

// While Redis is unreachable, fail a command after one reconnect attempt
// instead of holding the request for ~20 attempts.
export const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });

redis.on('connect', () => logger.info('redis connected'));
redis.on('error', (err) => logger.error({ err }, 'redis error'));
