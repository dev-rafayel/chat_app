import { z } from 'zod';
import {
  usernameField,
  phoneFields,
  normalizePhone,
} from '../../utils/fields.js';

export const registerSchema = z.object({
  body: z
    .object({
      username: usernameField,
      password: z.string().min(8).max(50),
      email: z.string().trim().toLowerCase().pipe(z.email()),
      ...phoneFields,
    })
    .transform(normalizePhone),
});

export const loginSchema = z.object({
  body: z.object({
    username: z.string().trim().min(1, 'Username is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
