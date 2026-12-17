import { env } from './config/env.js';
import { createApp } from './app.js';
import { startOutboxRelay } from './modules/outbox/outbox.relay.js';
import { syncBlocks } from './modules/blocks/blocks.service.js';
import { logger } from './utils/logger.js';

createApp().listen(env.CHAT_PORT, () => {
  logger.info({ port: env.CHAT_PORT }, 'chat listening');
});

startOutboxRelay();
void syncBlocks(); // logs its own errors
