// Redis hash per user: field = gateway pod id, value = open sockets on that pod.
// The key exists while the user is online on at least one pod.
export function presenceKey(userId: string): string {
  return `presence:${userId}`;
}

// "This user's online status may have changed": message = the user id.
// Gateways publish it when a user's first tab opens / last one closes;
// auth publishes it when someone changes their "show online" setting.
export const PRESENCE_CHANNEL = 'ws:presence';

// Redis hash: user id -> when they went offline (ISO time). Written by the
// gateway when a user's last tab on a pod closes; no TTL. Redis only: if it
// is wiped, people show no "last seen" until they next go offline.
export const LAST_SEEN_KEY = 'last-seen';

// Redis set of user ids whose account was deleted (users.deleted_at is the
// truth, in auth). Written by auth; chat and ws-gateway read it.
export const DELETED_USERS_KEY = 'users:deleted';

// "This account was just deleted": message = the user id. Published by auth.
// chat: they leave their groups. ws-gateway: their sockets are closed.
export const USER_DELETED_CHANNEL = 'users:deleted';

// Redis set of user ids that turned "show online" off (Privacy).
// Written by auth, read by ws-gateway: they count as offline for others.
export const HIDDEN_ONLINE_KEY = 'privacy:hidden-online';

// Redis set per user: the ids they blocked (a copy of chat.blocks, written
// by chat). ws-gateway reads it: blocked pairs don't see each other online
// or typing.
export function blockedKey(userId: string): string {
  return `blocks:${userId}`;
}
