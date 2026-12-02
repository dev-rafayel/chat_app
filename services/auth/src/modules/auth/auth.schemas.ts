import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    username: z
      .string()
      .regex(/^[A-Za-z0-9_]{3,32}$/, '3-32 letters, digits or _'),
    password: z.string().min(8).max(50),
    displayName: z.string().trim().min(1).max(32),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
