import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  // Better Stack log shipping: both set = on, either missing = off
  BETTER_STACK_SOURCE_TOKEN: z.string().optional(),
  // shown next to the token, e.g. s123456.eu-nbg-2.betterstackdata.com
  BETTER_STACK_INGESTING_HOST: z.string().optional(),
  DATABASE_URL: z.url(),
  // the same secret auth signs with: chat only VERIFIES access tokens
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  CHAT_PORT: z.coerce.number().int().positive().default(4002),
  // used to publish new messages to the ws-gateways
  REDIS_URL: z.url().default('redis://localhost:6379'),
  // the outbox relay sends events here; "host:port,host:port" -> a list
  KAFKA_BROKERS: z
    .string()
    .default('localhost:9092')
    .transform((s) => s.split(',').map((b) => b.trim())),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  console.error(
    'Invalid environment variables:\n' + z.prettifyError(result.error),
  );
  process.exit(1);
}

const env = result.data;

export { env };
