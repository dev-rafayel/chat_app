import type { WebSocket } from 'ws';
import type { PresenceSubscribeClientEvent } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { sendEvent } from './connections.js';
import { PRESENCE_CHANNEL } from './constants.js';
import { findOnline } from './ws.presence.js';

// who watches whom, on this gateway only
const watchersByUser = new Map<string, Set<WebSocket>>(); // Sam -> tabs watching Sam
const watchedBySocket = new Map<WebSocket, Set<string>>(); // tab -> users it watches

// "tell me about these users": remember them, then send their current status
export async function handlePresenceSubscribe(
  ws: WebSocket,
  event: PresenceSubscribeClientEvent,
): Promise<void> {
  const userIds = [...new Set(event.userIds)]; // drop duplicates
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
  let online: Set<string>;
  try {
    online = await findOnline(userIds);
  } catch (err) {
    logger.error({ err, userIds }, 'presence lookup failed');
    return;
  }

  for (const ws of tabs) {
    for (const userId of userIds) {
      sendEvent(ws, { type: 'presence', userId, online: online.has(userId) });
    }
  }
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
