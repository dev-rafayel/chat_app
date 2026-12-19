import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

// code requesting schema
export const requestResetSchema = z.object({
  body: z.object({
    email,
  }),
});

const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Code must be 6 digits');

// code checking schema (before showing the new password form)
export const verifyCodeSchema = z.object({
  body: z.object({
    email,
    code,
  }),
});

// code sending schema
export const resetPasswordSchema = z.object({
  body: z.object({
    email,
    code,
    newPassword: z.string().min(8).max(50), // same rules as registerSchema
  }),
});

export type RequestResetInput = z.infer<typeof requestResetSchema>['body'];
export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>['body'];
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>['body'];

// POST /auth/change-password: logged in, so the current password is the proof
export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(8).max(50), // same rules as registerSchema
    })
    .refine((b) => b.newPassword !== b.currentPassword, {
      message: 'New password must be different',
      path: ['newPassword'],
    }),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
