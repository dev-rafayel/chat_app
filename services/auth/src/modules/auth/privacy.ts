import { eq } from 'drizzle-orm';
import { HIDDEN_ONLINE_KEY, PRESENCE_CHANNEL } from '@chat/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { redis } from '../../utils/redis.js';
import { logger } from '../../utils/logger.js';

// The DB (users.show_online) is the truth; Redis holds a copy that
// ws-gateway reads: the set of users who hide their online status.

// "show online" changed: update the set, then tell the gateways to re-check
// this user, so people watching them see the change at once.
export async function setShowOnline(
  userId: string,
  showOnline: boolean,
): Promise<void> {
  if (showOnline) await redis.srem(HIDDEN_ONLINE_KEY, userId);
  else await redis.sadd(HIDDEN_ONLINE_KEY, userId);
  await redis.publish(PRESENCE_CHANNEL, userId);
}

// At startup: rebuild the set from the DB (Redis may have been emptied, or
// missed a change while it was down). One transaction: no moment where
// the set is empty and hidden users show as online.
export async function syncHiddenOnline(): Promise<void> {
  try {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.showOnline, false));
    const ids = rows.map((r) => r.id);

    const tx = redis.multi().del(HIDDEN_ONLINE_KEY);
    if (ids.length > 0) tx.sadd(HIDDEN_ONLINE_KEY, ...ids);
    await tx.exec();
    logger.info({ hidden: ids.length }, 'privacy synced to redis');
  } catch (err) {
    logger.error({ err }, 'privacy sync failed');
  }
}
