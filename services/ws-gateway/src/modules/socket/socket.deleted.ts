import { USER_DELETED_CHANNEL, WS_CLOSE_CODES } from '@chat/shared';
import { logger } from '../../utils/logger.js';
import { redisSubscriber } from '../../utils/redis.js';
import { closeUserSockets } from './socket.connections.js';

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
