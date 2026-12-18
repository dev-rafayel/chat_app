import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { PRESENCE_CHANNEL, blockedKey } from '@chat/shared';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import { blocks } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { redis } from '../../utils/redis.js';
import { CANNOT_BLOCK_SELF } from './blocks.constants.js';

// The DB (chat.blocks) is the truth. Redis holds a copy per user
// (blocks:<id>) that ws-gateway reads for online status and typing.

// The user ids I blocked, newest first
export async function listBlocks(myId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: blocks.blockedUserId })
    .from(blocks)
    .where(eq(blocks.userId, myId))
    .orderBy(desc(blocks.createdAt));
  return rows.map((r) => r.userId);
}

// Already blocked: nothing changes
export async function blockUser(myId: string, userId: string): Promise<void> {
  if (myId === userId) throw new AppError(CANNOT_BLOCK_SELF, 400);
  await db
    .insert(blocks)
    .values({ userId: myId, blockedUserId: userId })
    .onConflictDoNothing();
  await redis.sadd(blockedKey(myId), userId);
  await announce(myId, userId);
}

// Not blocked: nothing changes
export async function unblockUser(myId: string, userId: string): Promise<void> {
  await db
    .delete(blocks)
    .where(and(eq(blocks.userId, myId), eq(blocks.blockedUserId, userId)));
  await redis.srem(blockedKey(myId), userId);
  await announce(myId, userId);
}

// Which of `userIds` blocked me, or were blocked by me (one query). Used
// when putting people into a group: a block keeps them out of yours
export async function blockedAmong(
  tx: Tx,
  myId: string,
  userIds: string[],
): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await tx
    .select({ userId: blocks.userId, blockedUserId: blocks.blockedUserId })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.userId, myId), inArray(blocks.blockedUserId, userIds)),
        and(inArray(blocks.userId, userIds), eq(blocks.blockedUserId, myId)),
      ),
    );
  return [
    ...new Set(
      rows.map((r) => (r.userId === myId ? r.blockedUserId : r.userId)),
    ),
  ];
}

// Did either one block the other? (used when sending a message)
export async function isBlockedEitherWay(
  tx: Tx,
  a: string,
  b: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ userId: blocks.userId })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.userId, a), eq(blocks.blockedUserId, b)),
        and(eq(blocks.userId, b), eq(blocks.blockedUserId, a)),
      ),
    )
    .limit(1);
  return row !== undefined;
}

// both users' online status may look different to the other now:
// the gateways re-send it to whoever watches them
async function announce(a: string, b: string): Promise<void> {
  await redis
    .pipeline()
    .publish(PRESENCE_CHANNEL, a)
    .publish(PRESENCE_CHANNEL, b)
    .exec();
}

// At startup: rebuild every blocks:<id> set from the DB (Redis may have
// been emptied, or missed a change while it was down). One transaction.
export async function syncBlocks(): Promise<void> {
  try {
    const rows = await db
      .select({ userId: blocks.userId, blockedUserId: blocks.blockedUserId })
      .from(blocks);

    const byUser = new Map<string, string[]>();
    for (const r of rows) {
      const list = byUser.get(r.userId) ?? [];
      list.push(r.blockedUserId);
      byUser.set(r.userId, list);
    }

    const oldKeys = await scanKeys(blockedKey('*'));
    const tx = redis.multi();
    if (oldKeys.length > 0) tx.del(...oldKeys);
    for (const [userId, ids] of byUser) tx.sadd(blockedKey(userId), ...ids);
    await tx.exec();
    logger.info({ blocks: rows.length }, 'blocks synced to redis');
  } catch (err) {
    logger.error({ err }, 'blocks sync failed');
  }
}

// SCAN, not KEYS: doesn't stop Redis while it searches
async function scanKeys(pattern: string): Promise<string[]> {
  const keys: string[] = [];
  let cursor = '0';
  do {
    const [next, found] = await redis.scan(
      cursor,
      'MATCH',
      pattern,
      'COUNT',
      500,
    );
    keys.push(...found);
    cursor = next;
  } while (cursor !== '0');
  return keys;
}
