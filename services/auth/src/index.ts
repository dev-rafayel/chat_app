import { env } from "./config/env.js";
import { createApp } from "./app.js";

createApp().listen(env.AUTH_PORT, () => {
  console.log(`auth service is listening on :${env.AUTH_PORT}`); 
});