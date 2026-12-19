import { USER_DELETED_CHANNEL } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { closeUserSockets } from './connections.js';
import { ACCOUNT_DELETED_CLOSE_CODE } from './constants.js';

// Hears "this account was deleted" (published by auth) and closes that
// user's sockets here. Their access token may still be valid for a while:
// without this, an open tab would keep receiving messages.
export async function startDeletedUsersListener(): Promise<void> {
  redisSubscriber.on('message', (channel, userId) => {
    if (channel !== USER_DELETED_CHANNEL) {
      return; // another channel: not ours
    }
    closeUserSockets(userId, ACCOUNT_DELETED_CLOSE_CODE, 'account deleted');
  });

  await redisSubscriber.subscribe(USER_DELETED_CHANNEL);
  logger.info({ channel: USER_DELETED_CHANNEL }, 'subscribed to deleted users');
}
