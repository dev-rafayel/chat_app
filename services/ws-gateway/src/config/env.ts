import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']).default('development'),
  WS_GATEWAY_PORT: z.coerce.number().int().positive().default(4003),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  CORS_ORIGIN: z.url().default('http://localhost:5173'),
  REDIS_URL: z.url().default('redis://localhost:6379'),
  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])
    .default('info'),
  // Better Stack log shipping: both set = on, either missing = off
  BETTER_STACK_SOURCE_TOKEN: z.string().optional(),
  // shown next to the token, e.g. s123456.eu-nbg-2.betterstackdata.com
  BETTER_STACK_INGESTING_HOST: z.string().optional(),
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
