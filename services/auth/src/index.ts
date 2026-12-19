import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { checkEmailConfig } from "./utils/email.js";
import { logger } from "./utils/logger.js";
import { startActivationCleanup } from "./modules/activation/activation.cleanup.js";
import { syncHiddenOnline } from "./modules/privacy/privacy.service.js";
import { syncDeletedUsers } from "./modules/users/deleted-users.service.js";

createApp().listen(env.AUTH_PORT, () => {
  logger.info({ port: env.AUTH_PORT }, 'auth listening');
  void checkEmailConfig(); // only logs, never stops the server
  startActivationCleanup(); // deletes accounts not activated in time
  void syncHiddenOnline(); // Privacy: DB -> Redis copy for ws-gateway
  void syncDeletedUsers(); // deleted accounts: DB -> Redis for chat, gateway
});