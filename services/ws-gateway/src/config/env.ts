import { z } from 'zod';
import { baseEnvSchema, envFields, parseEnv } from '@chat/shared/server';

export const env = parseEnv(
  baseEnvSchema.extend({
    WS_GATEWAY_PORT: envFields.port(4003),
    JWT_ACCESS_SECRET: envFields.JWT_ACCESS_SECRET,
    CORS_ORIGIN: z.url().default('http://localhost:5173'),
    REDIS_URL: envFields.REDIS_URL,
  }),
);
