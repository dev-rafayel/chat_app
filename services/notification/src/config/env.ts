import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  // Better Stack log shipping: both set = on, either missing = off
  BETTER_STACK_SOURCE_TOKEN: z.string().optional(),
  BETTER_STACK_INGESTING_HOST: z.string().optional(),
  DATABASE_URL: z.url(),
  // where the consumer reads chat.messages from; "host:port,host:port" -> a list
  KAFKA_BROKERS: z
    .string()
    .default('localhost:9092')
    .transform((s) => s.split(',').map((b) => b.trim())),
  // to publish notification.new on ws:deliver (the gateways deliver it)
  REDIS_URL: z.url().default('redis://localhost:6379'),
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
