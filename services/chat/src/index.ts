import { env } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

createApp().listen(env.CHAT_PORT, () => {
  logger.info({ port: env.CHAT_PORT }, 'chat listening');
});
