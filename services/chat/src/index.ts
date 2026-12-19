import { env } from './config/env.js';
import { createApp } from './app.js';
import { startOutboxRelay } from './modules/outbox/outbox.relay.js';
import { syncBlocks } from './modules/blocks/blocks.service.js';
import { logger } from './utils/logger.js';
import { syncMemberSets } from './utils/memberSets.js';
import { startDeletedUsers } from './utils/deletedUsers.js';
import { leaveGroupsOfDeleted } from './modules/groups/deleted-members.service.js';

createApp().listen(env.CHAT_PORT, () => {
  logger.info({ port: env.CHAT_PORT }, 'chat listening');
});

startOutboxRelay();
// Redis copies that ws-gateway reads; both log their own errors
void syncMemberSets(); // chat members: for typing
void syncBlocks(); // who blocked whom: for online status and typing
// deleted accounts (written by auth): their texts are hidden, and they
// leave their groups
void startDeletedUsers(leaveGroupsOfDeleted);
