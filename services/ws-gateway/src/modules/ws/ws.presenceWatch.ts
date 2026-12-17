import type { WebSocket } from 'ws';
import {
  PRESENCE_CHANNEL,
  type PresenceSubscribeClientEvent,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { sendEvent } from './connections.js';
import { blockedPairs } from './ws.blocks.js';
import { findOnline } from './ws.presence.js';

// who watches whom, on this gateway only
const watchersByUser = new Map<string, Set<WebSocket>>(); // Sam -> tabs watching Sam
const watchedBySocket = new Map<WebSocket, Set<string>>(); // tab -> users it watches
// whose tab it is (the answer depends on the viewer: blocks)
const viewerOf = new WeakMap<WebSocket, string>();

// "tell me about these users": remember them, then send their current status
export async function handlePresenceSubscribe(
  ws: WebSocket,
  viewerId: string,
  event: PresenceSubscribeClientEvent,
): Promise<void> {
  const userIds = [...new Set(event.userIds)]; // drop duplicates
  viewerOf.set(ws, viewerId);
  setWatched(ws, userIds);
  await sendStatuses([ws], userIds);
}

// Hears "userId's status may have changed" from any gateway (ws:presence)
// and sends their real status to the tabs here that watch them.
export async function startPresenceListener(): Promise<void> {
  redisSubscriber.on('message', (channel, userId) => {
    if (channel !== PRESENCE_CHANNEL) {
      return; // another channel (ws:deliver): not ours
    }
    void notifyWatchers(userId);
  });

  await redisSubscriber.subscribe(PRESENCE_CHANNEL);
  logger.info({ channel: PRESENCE_CHANNEL }, 'subscribed to presence channel');
}

async function notifyWatchers(userId: string): Promise<void> {
  const tabs = getWatchers(userId);
  if (tabs.size === 0) {
    return; // nobody here watches them: don't even ask Redis
  }
  await sendStatuses(tabs, [userId]);
}

// look these users up in Redis and send each status to these tabs
async function sendStatuses(
  tabs: Iterable<WebSocket>,
  userIds: string[],
): Promise<void> {
  const tabList = [...tabs];
  let online: Set<string>;
  let hidden: Set<string>; // "tabIndex:userId" pairs that are blocked
  try {
    online = await findOnline(userIds);
    hidden = await findBlocked(tabList, [...online]);
  } catch (err) {
    logger.error({ err, userIds }, 'presence lookup failed');
    return;
  }

  tabList.forEach((ws, t) => {
    for (const userId of userIds) {
      // blocked either way: shown as offline to each other
      const isOnline = online.has(userId) && !hidden.has(`${t}:${userId}`);
      sendEvent(ws, { type: 'presence', userId, online: isOnline });
    }
  });
}

// Which (tab, online user) pairs are blocked. Only online users are
// checked: an offline one is sent as offline anyway.
async function findBlocked(
  tabs: WebSocket[],
  onlineIds: string[],
): Promise<Set<string>> {
  const keys: string[] = [];
  const pairs: [string, string][] = [];
  tabs.forEach((ws, t) => {
    const viewerId = viewerOf.get(ws);
    if (!viewerId) return;
    for (const userId of onlineIds) {
      keys.push(`${t}:${userId}`);
      pairs.push([viewerId, userId]);
    }
  });

  const blocked = await blockedPairs(pairs);
  return new Set(keys.filter((_, i) => blocked[i]));
}

// the tabs on this gateway that watch userId
export function getWatchers(userId: string): Set<WebSocket> {
  return watchersByUser.get(userId) ?? new Set();
}

// forget everything this tab watches (on a new list, and when it closes)
export function unwatchAll(ws: WebSocket): void {
  for (const userId of watchedBySocket.get(ws) ?? []) {
    const sockets = watchersByUser.get(userId);
    sockets?.delete(ws);
    if (sockets?.size === 0) {
      watchersByUser.delete(userId);
    }
  }
  watchedBySocket.delete(ws);
}

// replaces the list of users this tab watches
function setWatched(ws: WebSocket, userIds: string[]): void {
  unwatchAll(ws);
  watchedBySocket.set(ws, new Set(userIds));

  for (const userId of userIds) {
    let sockets = watchersByUser.get(userId);
    if (!sockets) {
      sockets = new Set();
      watchersByUser.set(userId, sockets);
    }
    sockets.add(ws);
  }
}
