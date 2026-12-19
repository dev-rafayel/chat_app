import { z } from 'zod';
import { baseEnvSchema, envFields, parseEnv } from '@chat/shared/server';

export const env = parseEnv(
  baseEnvSchema.extend({
    DATABASE_URL: envFields.DATABASE_URL,
    // Privacy: who hides their online status is mirrored here for ws-gateway
    REDIS_URL: envFields.REDIS_URL,
    JWT_ACCESS_SECRET: envFields.JWT_ACCESS_SECRET,
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce
      .number()
      .int()
      .positive()
      .default(7),
    AUTH_PORT: envFields.port(4001),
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
  }),
);
