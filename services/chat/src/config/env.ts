import { baseEnvSchema, envFields, parseEnv } from '@chat/shared/server';

export const env = parseEnv(
  baseEnvSchema.extend({
    DATABASE_URL: envFields.DATABASE_URL,
    JWT_ACCESS_SECRET: envFields.JWT_ACCESS_SECRET,
    CHAT_PORT: envFields.port(4002),
    // used to publish new messages to the ws-gateways
    REDIS_URL: envFields.REDIS_URL,
    // the outbox relay sends events here
    KAFKA_BROKERS: envFields.KAFKA_BROKERS,
  }),
);
