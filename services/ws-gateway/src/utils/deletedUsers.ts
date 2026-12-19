import { DELETED_USERS_KEY } from '@chat/shared';
import { redis } from './redis.js';

// Reads the users:deleted set that auth writes. A deleted account's access
// token still works for a few minutes: the ticket route and the upgrade
// check this, so a closed tab can't connect again with it.
export async function isDeletedUser(userId: string): Promise<boolean> {
  return (await redis.sismember(DELETED_USERS_KEY, userId)) === 1;
}
