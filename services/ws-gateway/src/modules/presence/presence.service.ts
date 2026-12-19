import crypto from 'node:crypto';
import type { WebSocketServer } from 'ws';
import {
  DELETED_USERS_KEY,
  HIDDEN_ONLINE_KEY,
  LAST_SEEN_KEY,
  PRESENCE_CHANNEL,
  presenceKey,
  type PresenceStatus,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import {
  countConnections,
  getConnectedUserIds,
} from '../socket/socket.connections.js';
import {
  OFFLINE_GRACE_MS,
  PRESENCE_REFRESH_MS,
  PRESENCE_TTL_MS,
} from './presence.constants.js';

const podId = crypto.randomUUID();
let stopped = false;
// users whose last tab here closed, waiting OFFLINE_GRACE_MS to go offline
const offlineTimers = new Map<string, NodeJS.Timeout>();

// Writes how many tabs userId has open here. announce: their first tab here
// opened / last one closed, so tell all gateways their status may have changed.
// closedAt: when the last tab closed (saved as "last seen"; default now).
export async function updatePresence(
  userId: string,
  { announce = false, closedAt = new Date().toISOString() } = {},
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
        .hset(LAST_SEEN_KEY, userId, closedAt)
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

// The status of these users, on any gateway (one Redis round trip), as
// everyone may see it. Blocks are per viewer: checked in ws.presenceWatch.ts.
export async function findPresence(
  userIds: string[],
): Promise<Map<string, PresenceStatus>> {
  const presence = new Map<string, PresenceStatus>();
  if (userIds.length === 0) {
    return presence;
  }

  // four answers per user, still one round trip: is a tab open, did they
  // hide their online status (Privacy), was the account deleted (both sets
  // are written by auth), and when they last went offline
  const pipeline = redis.pipeline();
  for (const userId of userIds) {
    pipeline.exists(presenceKey(userId));
    pipeline.sismember(HIDDEN_ONLINE_KEY, userId);
    pipeline.sismember(DELETED_USERS_KEY, userId);
    pipeline.hget(LAST_SEEN_KEY, userId);
  }
  const results = (await pipeline.exec()) ?? [];

  userIds.forEach((userId, i) => {
    const answers = results.slice(i * 4, i * 4 + 4);
    for (const [err] of answers) if (err) throw err;
    const [exists, hidden, deleted, lastSeenAt] = answers.map(
      ([, value]) => value,
    );

    if (hidden === 1 || deleted === 1) {
      // hidden or deleted = offline with no "last seen", to everyone, even
      // while connected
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

// Their last tab here closed: go offline after OFFLINE_GRACE_MS, unless a
// tab opens before that (cancelOffline). Until then the Redis entry stays,
// so everyone still sees them online.
export function scheduleOffline(userId: string): void {
  const closedAt = new Date().toISOString(); // the real close time, not +5s
  clearTimeout(offlineTimers.get(userId));
  offlineTimers.set(
    userId,
    setTimeout(() => {
      offlineTimers.delete(userId);
      void updatePresence(userId, { announce: true, closedAt });
    }, OFFLINE_GRACE_MS),
  );
}

// A tab opened. true = they were waiting to go offline, so to everyone
// they never left: nothing to announce.
export function cancelOffline(userId: string): boolean {
  const timer = offlineTimers.get(userId);
  if (!timer) {
    return false;
  }
  clearTimeout(timer);
  offlineTimers.delete(userId);
  return true;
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

  // the waiting ones too: their timers won't fire after shutdown
  const waiting = [...offlineTimers.keys()];
  for (const timer of offlineTimers.values()) clearTimeout(timer);
  offlineTimers.clear();

  const now = new Date().toISOString();
  const pipeline = redis.pipeline();
  for (const userId of [...getConnectedUserIds(), ...waiting]) {
    pipeline.hdel(presenceKey(userId), podId);
    pipeline.hset(LAST_SEEN_KEY, userId, now);
    pipeline.publish(PRESENCE_CHANNEL, userId); // they may be offline now
  }
  await pipeline.exec();
}
