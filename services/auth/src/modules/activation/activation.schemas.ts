import { z } from 'zod';

// the token from the activation link (base64url of 32 random bytes = 43 chars)
export const activateSchema = z.object({
  body: z.object({
    token: z.string().trim().min(1, 'Token is required').max(128),
  }),
});
export const resendActivationSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
  }),
});
