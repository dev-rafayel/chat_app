import { env } from './config/env.js';
import { createApp } from './app.js';
import { startOutboxRelay } from './modules/outbox/outbox.relay.js';
import { logger } from './utils/logger.js';
import { syncMemberSets } from './utils/memberSets.js';

createApp().listen(env.CHAT_PORT, () => {
  logger.info({ port: env.CHAT_PORT }, 'chat listening');
});

startOutboxRelay();
void syncMemberSets(); // logs its own errors
