import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { checkEmailConfig } from "./modules/auth/password/email.js";
import { logger } from "./utils/logger.js";

createApp().listen(env.AUTH_PORT, () => {
  logger.info({ port: env.AUTH_PORT }, 'auth listening');
  void checkEmailConfig(); // only logs, never stops the server
});