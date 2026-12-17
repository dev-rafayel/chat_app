import { blockedKey } from '@chat/shared';
import { redis } from '../../utils/redis.js';

// For each pair [a, b]: did either one block the other? One round trip.
// Reads the blocks:<id> sets that chat writes.
export async function blockedPairs(
  pairs: [string, string][],
): Promise<boolean[]> {
  if (pairs.length === 0) return [];

  const pipeline = redis.pipeline();
  for (const [a, b] of pairs) {
    pipeline.sismember(blockedKey(a), b);
    pipeline.sismember(blockedKey(b), a);
  }
  const results = (await pipeline.exec()) ?? [];

  return pairs.map((_, i) => {
    const [aErr, aBlockedB] = results[i * 2]!;
    const [bErr, bBlockedA] = results[i * 2 + 1]!;
    if (aErr) throw aErr;
    if (bErr) throw bErr;
    return aBlockedB === 1 || bBlockedA === 1;
  });
}
