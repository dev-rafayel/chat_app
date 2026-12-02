import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  AUTH_PORT: z.coerce.number().int().positive().default(4001),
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
