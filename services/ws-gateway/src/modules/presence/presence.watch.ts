import type { WebSocket } from 'ws';
import {
  PRESENCE_CHANNEL,
  type PresenceStatus,
  type PresenceSubscribeClientEvent,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { sendEvent } from '../socket/socket.connections.js';
import { blockedPairs } from '../../utils/blocks.js';
import { OFFLINE } from './presence.constants.js';
import { findPresence } from './presence.service.js';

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
  let presence: Map<string, PresenceStatus>;
  let hidden: Set<string>; // "tabIndex:userId" pairs that are blocked
  try {
    presence = await findPresence(userIds);
    // only users with something to hide: online, or a "last seen"
    const visible = userIds.filter((id) => {
      const p = presence.get(id);
      return p && (p.online || p.lastSeenAt);
    });
    hidden = await findBlocked(tabList, visible);
  } catch (err) {
    logger.error({ err, userIds }, 'presence lookup failed');
    return;
  }

  tabList.forEach((ws, t) => {
    for (const userId of userIds) {
      // blocked either way: offline, no "last seen", to each other
      const p = hidden.has(`${t}:${userId}`)
        ? OFFLINE
        : (presence.get(userId) ?? OFFLINE);
      sendEvent(ws, { type: 'presence', userId, ...p });
    }
  });
}

// Which (tab, user) pairs are blocked. Only users with something to hide
// are checked: the rest are sent as plain offline anyway.
async function findBlocked(
  tabs: WebSocket[],
  userIds: string[],
): Promise<Set<string>> {
  const keys: string[] = [];
  const pairs: [string, string][] = [];
  tabs.forEach((ws, t) => {
    const viewerId = viewerOf.get(ws);
    if (!viewerId) return;
    for (const userId of userIds) {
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
