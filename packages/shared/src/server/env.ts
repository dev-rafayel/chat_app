import { z } from 'zod';

// What every service reads from its environment: how to log. Each service
// adds its own settings with baseEnvSchema.extend({ ... }) and checks them
// once at startup with parseEnv
export const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  // Better Stack log shipping: both set = on, either missing = off
  BETTER_STACK_SOURCE_TOKEN: z.string().optional(),
  // shown next to the token, e.g. s123456.eu-nbg-2.betterstackdata.com
  BETTER_STACK_INGESTING_HOST: z.string().optional(),
});

export type BaseEnv = z.infer<typeof baseEnvSchema>;

// Settings several services have, the same way everywhere
export const envFields = {
  DATABASE_URL: z.url(),
  // auth signs access tokens with it; the other services only VERIFY them
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  REDIS_URL: z.url().default('redis://localhost:6379'),
  // "host:port,host:port" -> a list
  KAFKA_BROKERS: z
    .string()
    .default('localhost:9092')
    .transform((s) => s.split(',').map((b) => b.trim())),
  // a port number, with this service's default
  port: (fallback: number) =>
    z.coerce.number().int().positive().default(fallback),
};

// process.env, checked against `schema`. Anything missing or wrong: every
// problem is printed and the service stops (better than failing later,
// halfway through a request)
export function parseEnv<T extends z.ZodType>(schema: T): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    console.error(
      'Invalid environment variables:\n' + z.prettifyError(result.error),
    );
    process.exit(1);
  }
  return result.data;
}
