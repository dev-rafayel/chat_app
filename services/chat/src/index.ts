import { env } from './config/env.js';
import { createApp } from './app.js';
import { startOutboxRelay } from './modules/outbox/outbox.relay.js';

createApp().listen(env.CHAT_PORT, () => {
  console.log(`chat service is listening on :${env.CHAT_PORT}`);
});

startOutboxRelay();
