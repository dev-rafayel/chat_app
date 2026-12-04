import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

// code requesting schema
export const requestResetSchema = z.object({
  body: z.object({
    email,
  }),
});

// code sending schema
export const resetPasswordSchema = z.object({
  body: z.object({
    email,
    code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
    newPassword: z.string().min(8).max(50), // same rules as registerSchema
  }),
});

export type RequestResetInput = z.infer<typeof requestResetSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];
