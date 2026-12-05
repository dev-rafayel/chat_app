import crypto from 'node:crypto';
import type { WebSocketServer } from 'ws';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { countConnections, getConnectedUserIds } from './connections.js';
import { PRESENCE_REFRESH_MS, PRESENCE_TTL_MS } from './constants.js';

const podId = crypto.randomUUID();
let stopped = false;

function presenceKey(userId: string): string {
  return `presence:${userId}`;
}

export function updatePresence(userId: string): void {
  if (stopped) {
    return;
  }

  const key = presenceKey(userId);
  const count = countConnections(userId);

  const update =
    count > 0
      ? redis
          .multi()
          .hset(key, podId, count)
          .pexpire(key, PRESENCE_TTL_MS)
          .exec()
      : redis.hdel(key, podId);

  update.catch((err) =>
    logger.error({ err, userId }, 'presence update failed'),
  );
}

export function startPresenceRefresh(wss: WebSocketServer): void {
  const interval = setInterval(() => {
    for (const userId of getConnectedUserIds()) {
      updatePresence(userId);
    }
  }, PRESENCE_REFRESH_MS);

  wss.on('close', () => clearInterval(interval));
}

export async function clearPresence(): Promise<void> {
  stopped = true;

  const pipeline = redis.pipeline();
  for (const userId of getConnectedUserIds()) {
    pipeline.hdel(presenceKey(userId), podId);
  }
  await pipeline.exec();
}
