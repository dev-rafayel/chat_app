import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    username: z
      .string()
      .regex(/^[A-Za-z0-9_]{3,32}$/, '3-32 letters, digits or _'),
    password: z.string().min(8).max(50),
    displayName: z.string().trim().min(1).max(32),
    email: z.string().trim().toLowerCase().pipe(z.email()),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    username: z.string().trim().min(1, 'Username is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];

export const searchUsersSchema = z.object({
  query: z.object({
    search: z.string().trim().min(1).max(32),
  }),
});

export const usersByIdsSchema = z.object({
  query: z.object({
    ids: z
      .string()
      .trim()
      // "a, b,,a" -> ["a", "b"]: split, trim each, drop empties, de-duplicate
      .transform((raw) => {
        const ids = raw
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean);
        return [...new Set(ids)];
      })
      .pipe(z.array(z.uuid()).min(1).max(100)),
  }),
});

export type UsersByIdsQuery = z.infer<typeof usersByIdsSchema>['query'];
