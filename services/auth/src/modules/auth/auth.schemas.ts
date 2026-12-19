import { z } from 'zod';
import { toE164 } from './phone.js';

// A phone number as the forms send it (register, "New chat"): the number as
// typed ("091 23 45 67" or "+374 91 234567") and the picked country's ISO
// code ("AM"), needed for a local number, ignored when it starts with +.
const phoneFields = {
  phone: z
    .string({ error: 'Phone number is required' })
    .trim()
    .min(1, 'Phone number is required')
    .max(32),
  country: z.string().trim().toUpperCase().length(2).optional(),
};

// For .transform(): { phone, country, ...rest } -> { ...rest, phone } with
// phone in the stored form (E.164, "+37491234567"), or a "phone" error.
// Shared by register and find-by-phone, so a registered number is found.
function normalizePhone<T extends { phone: string; country?: string }>(
  { phone, country, ...rest }: T,
  ctx: z.RefinementCtx,
) {
  const e164 = toE164(phone, country);
  if (!e164) {
    ctx.addIssue({
      code: 'custom',
      path: ['phone'],
      message: 'Invalid phone number',
    });
    return z.NEVER;
  }
  return { ...rest, phone: e164 };
}

// register and PATCH /auth/me: the same rule both times
const usernameField = z
  .string()
  .regex(/^[A-Za-z0-9_]{3,32}$/, '3-32 letters, digits or _');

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

// PATCH /auth/me: what the user chose on the welcome screen
// Change only the fields that are sent (at least one)
export const updateMeSchema = z.object({
  body: z
    .object({
      displayName: z
        .string({ error: 'Name is required' })
        .trim()
        .min(1, 'Name is required')
        .max(32, 'At most 32 characters')
        .optional(),
      showOnline: z.boolean().optional(), // Privacy: others see you online
      // Settings → Account. (The phone number isn't here: a new one must
      // be confirmed with an emailed code, see phone-change/)
      username: usernameField.optional(),
    })
    .refine((b) => Object.values(b).some((v) => v !== undefined), {
      message: 'Nothing to update',
    }),
});

// DELETE /auth/me: the password proves it's really them
export const deleteMeSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Password is required'),
  }),
});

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

export const loginSchema = z.object({
  body: z.object({
    username: z.string().trim().min(1, 'Username is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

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

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type UpdateMeInput = z.infer<typeof updateMeSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];
export type DeleteMeInput = z.infer<typeof deleteMeSchema>['body'];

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

// POST /auth/users/find-by-phone { phone, country }: a POST, not a GET with
// ?phone=..., because URLs are logged (and shipped to Better Stack)
export const findByPhoneSchema = z.object({
  body: z.object(phoneFields).transform(normalizePhone),
});

export type FindByPhoneInput = z.infer<typeof findByPhoneSchema>['body'];

// POST /auth/me/phone/code: the new number ("+374 91 234567", or a local
// one with its country), stored the same way as at register
export const requestPhoneCodeSchema = z.object({
  body: z.object(phoneFields).transform(normalizePhone),
});

// POST /auth/me/phone: the code from the email
export const confirmPhoneSchema = z.object({
  body: z.object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Code must be 6 digits'),
  }),
});
