import { DELETED_USERS_KEY, USER_DELETED_CHANNEL } from '@chat/shared';
import { logger } from './logger.js';
import { redis } from './redis.js';

// Deleted accounts (auth owns users.deleted_at and writes the Redis set).
// Kept in memory here, so turning a message into API output stays sync:
// loaded from the set at startup, then added to from the channel.
const deleted = new Set<string>();

export function isDeletedUser(userId: string): boolean {
  return deleted.has(userId);
}

// A text by a deleted account goes out as '' + unavailable (the DB keeps
// it: soft delete). Only texts: a group line ("X added Y") stays as it is.
export function hideIfDeleted<T extends { authorId: string; body: string }>(
  message: T,
  kind: string = 'text',
): T & { unavailable?: true } {
  return kind === 'text' && deleted.has(message.authorId)
    ? { ...message, body: '', unavailable: true }
    : message;
}

// Subscribes, then loads the set: an account deleted in between is in one
// or the other, never missed. onDeleted runs for each one, also for old
// ones at startup (catches up on what happened while chat was down).
export async function startDeletedUsers(
  onDeleted: (userIds: string[]) => Promise<void>,
): Promise<void> {
  const sub = redis.duplicate(); // a subscribed connection can't run commands
  sub.on('message', (_channel, userId: string) => {
    deleted.add(userId);
    void onDeleted([userId]);
  });
  try {
    await sub.subscribe(USER_DELETED_CHANNEL);
    const ids = await redis.smembers(DELETED_USERS_KEY);
    for (const id of ids) deleted.add(id);
    logger.info({ deleted: ids.length }, 'deleted users loaded');
    if (ids.length > 0) await onDeleted(ids);
  } catch (err) {
    logger.error({ err }, 'deleted users start failed');
  }
}
