import { baseEnvSchema, envFields, parseEnv } from '@chat/shared/server';

export const env = parseEnv(
  baseEnvSchema.extend({
    DATABASE_URL: envFields.DATABASE_URL,
    JWT_ACCESS_SECRET: envFields.JWT_ACCESS_SECRET,
    NOTIFICATION_PORT: envFields.port(4004),
    // where the consumer reads chat.messages from
    KAFKA_BROKERS: envFields.KAFKA_BROKERS,
    // to publish notification.new on ws:deliver (the gateways deliver it)
    REDIS_URL: envFields.REDIS_URL,
  }),
);
