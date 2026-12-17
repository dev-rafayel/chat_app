import crypto from 'node:crypto';
import type { WebSocketServer } from 'ws';
import {
  HIDDEN_ONLINE_KEY,
  LAST_SEEN_KEY,
  PRESENCE_CHANNEL,
  presenceKey,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { countConnections, getConnectedUserIds } from './connections.js';
import { PRESENCE_REFRESH_MS, PRESENCE_TTL_MS } from './constants.js';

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
      // their last tab here closed: remember when (shown as "last seen")
      await redis
        .multi()
        .hdel(key, podId)
        .hset(LAST_SEEN_KEY, userId, new Date().toISOString())
        .exec();
    }

    // after the write, so other gateways read the new status
    if (announce) {
      await redis.publish(PRESENCE_CHANNEL, userId);
    }
  } catch (err) {
    logger.error({ err, userId }, 'presence update failed');
  }
}

// online / last seen, as everyone may see it (blocks are per viewer:
// checked later, in ws.presenceWatch.ts)
export type Presence = { online: boolean; lastSeenAt: string | null };

// The status of these users, on any gateway (one Redis round trip)
export async function findPresence(
  userIds: string[],
): Promise<Map<string, Presence>> {
  const presence = new Map<string, Presence>();
  if (userIds.length === 0) {
    return presence;
  }

  // three answers per user, still one round trip: is a tab open, did they
  // hide their online status (Privacy; the set is written by auth), and
  // when they last went offline
  const pipeline = redis.pipeline();
  for (const userId of userIds) {
    pipeline.exists(presenceKey(userId));
    pipeline.sismember(HIDDEN_ONLINE_KEY, userId);
    pipeline.hget(LAST_SEEN_KEY, userId);
  }
  const results = (await pipeline.exec()) ?? [];

  userIds.forEach((userId, i) => {
    const answers = results.slice(i * 3, i * 3 + 3);
    for (const [err] of answers) if (err) throw err;
    const [exists, hidden, lastSeenAt] = answers.map(([, value]) => value);

    if (hidden === 1) {
      // hidden = offline with no "last seen", to everyone, even while connected
      presence.set(userId, { online: false, lastSeenAt: null });
    } else if (exists === 1) {
      presence.set(userId, { online: true, lastSeenAt: null });
    } else {
      presence.set(userId, {
        online: false,
        lastSeenAt: (lastSeenAt as string | null) ?? null,
      });
    }
  });
  return presence;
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

  const now = new Date().toISOString();
  const pipeline = redis.pipeline();
  for (const userId of getConnectedUserIds()) {
    pipeline.hdel(presenceKey(userId), podId);
    pipeline.hset(LAST_SEEN_KEY, userId, now);
    pipeline.publish(PRESENCE_CHANNEL, userId); // they may be offline now
  }
  await pipeline.exec();
}
