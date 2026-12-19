import {
  DELETED_USERS_KEY,
  USER_DELETED_CHANNEL,
  WS_CLOSE_CODES,
} from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redis, redisSubscriber } from '../../utils/redis.js';
import { closeUserSockets } from './socket.connections.js';

// Their access token may still be valid for a few minutes after deleting
// the account: the ticket route and the upgrade check this, so a closed
// tab can't connect again with it.
export async function isDeletedUser(userId: string): Promise<boolean> {
  return (await redis.sismember(DELETED_USERS_KEY, userId)) === 1;
}

// Hears "this account was deleted" (published by auth) and closes that
// user's sockets here, with a code that tells the app not to reconnect.
export async function startDeletedUsersListener(): Promise<void> {
  redisSubscriber.on('message', (channel, userId) => {
    if (channel !== USER_DELETED_CHANNEL) {
      return; // another channel: not ours
    }
    closeUserSockets(userId, WS_CLOSE_CODES.ACCOUNT_DELETED, 'account deleted');
  });

  await redisSubscriber.subscribe(USER_DELETED_CHANNEL);
  logger.info({ channel: USER_DELETED_CHANNEL }, 'subscribed to deleted users');
}
