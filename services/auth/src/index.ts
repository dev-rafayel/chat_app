import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { checkEmailConfig } from "./modules/auth/password/email.js";

createApp().listen(env.AUTH_PORT, () => {
  console.log(`auth service is listening on :${env.AUTH_PORT}`);
  void checkEmailConfig(); // only logs, never stops the server
});