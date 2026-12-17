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
  // Privacy: who hides their online status is mirrored here for ws-gateway
  REDIS_URL: z.url().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  AUTH_PORT: z.coerce.number().int().positive().default(4001),
  // the web app's address: links in emails (e.g. account activation) point here
  APP_URL: z.url().default('http://localhost:3000'),

  // password reset
  RESET_CODE_SECRET: z
    .string()
    .min(32, 'RESET_CODE_SECRET must be at least 32 characters'),
  // email (SMTP). Optional: without SMTP_USER + SMTP_PASS the code is printed
  // to the console instead of emailed (dev mode)
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().positive().default(465), // 465 = TLS from the start
  SMTP_USER: z.string().optional(), // e.g. yourname@gmail.com
  // Google shows App Passwords as "abcd efgh ijkl mnop": strip the spaces
  SMTP_PASS: z
    .string()
    .transform((s) => s.replace(/\s/g, ''))
    .optional(),
  SMTP_FROM: z.string().optional(), // defaults to SMTP_USER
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
