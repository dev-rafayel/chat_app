import { isNotNull } from 'drizzle-orm';
import { DELETED_USERS_KEY, USER_DELETED_CHANNEL } from '@chat/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { redis } from '../../utils/redis.js';
import { logger } from '../../utils/logger.js';

// The DB (users.deleted_at) is the truth; Redis holds a copy that chat and
// ws-gateway read: the set of deleted users.

// An account was just deleted: add it to the set, then tell chat (leave
// the groups) and the gateways (close the sockets).
export async function announceDeleted(userId: string): Promise<void> {
  await redis.sadd(DELETED_USERS_KEY, userId);
  await redis.publish(USER_DELETED_CHANNEL, userId);
}

// At startup: rebuild the set from the DB (Redis may have been emptied).
// One transaction: no moment where the set is empty.
export async function syncDeletedUsers(): Promise<void> {
  try {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(isNotNull(users.deletedAt));
    const ids = rows.map((r) => r.id);

    const tx = redis.multi().del(DELETED_USERS_KEY);
    if (ids.length > 0) tx.sadd(DELETED_USERS_KEY, ...ids);
    await tx.exec();
    logger.info({ deleted: ids.length }, 'deleted users synced to redis');
  } catch (err) {
    logger.error({ err }, 'deleted users sync failed');
  }
}
