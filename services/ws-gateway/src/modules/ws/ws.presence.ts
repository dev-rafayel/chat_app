import crypto from 'node:crypto';
import type { WebSocketServer } from 'ws';
import { presenceKey } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { countConnections, getConnectedUserIds } from './connections.js';
import {
  PRESENCE_CHANNEL,
  PRESENCE_REFRESH_MS,
  PRESENCE_TTL_MS,
} from './constants.js';

const podId = crypto.randomUUID();
let stopped = false;

// Writes how many tabs userId has open here. announce: their first tab here
// opened / last one closed, so tell all gateways their status may have changed.
export async function updatePresence(
  userId: string,
  { announce = false } = {},
): Promise<void> {
  if (stopped) {
    return;
  }

  const key = presenceKey(userId);
  const count = countConnections(userId);

  try {
    if (count > 0) {
      await redis
        .multi()
        .hset(key, podId, count)
        .pexpire(key, PRESENCE_TTL_MS)
        .exec();
    } else {
      await redis.hdel(key, podId);
    }

    // after the write, so other gateways read the new status
    if (announce) {
      await redis.publish(PRESENCE_CHANNEL, userId);
    }
  } catch (err) {
    logger.error({ err, userId }, 'presence update failed');
  }
}

// Which of these users are online now, on any gateway (one Redis round trip)
export async function findOnline(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) {
    return new Set();
  }

  const pipeline = redis.pipeline();
  for (const userId of userIds) {
    pipeline.exists(presenceKey(userId));
  }
  const results = (await pipeline.exec()) ?? [];

  const online = new Set<string>();
  results.forEach(([err, exists], i) => {
    if (err) {
      throw err;
    }
    if (exists === 1) {
      online.add(userIds[i]!);
    }
  });
  return online;
}

export function startPresenceRefresh(wss: WebSocketServer): void {
  const interval = setInterval(() => {
    for (const userId of getConnectedUserIds()) {
      void updatePresence(userId);
    }
  }, PRESENCE_REFRESH_MS);

  wss.on('close', () => clearInterval(interval));
}

export async function clearPresence(): Promise<void> {
  stopped = true;

  const pipeline = redis.pipeline();
  for (const userId of getConnectedUserIds()) {
    pipeline.hdel(presenceKey(userId), podId);
    pipeline.publish(PRESENCE_CHANNEL, userId); // they may be offline now
  }
  await pipeline.exec();
}
