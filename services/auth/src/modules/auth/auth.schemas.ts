import { z } from 'zod';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

export const registerSchema = z.object({
  body: z
    .object({
      username: z
        .string()
        .regex(/^[A-Za-z0-9_]{3,32}$/, '3-32 letters, digits or _'),
      password: z.string().min(8).max(50),
      email: z.string().trim().toLowerCase().pipe(z.email()),
      // as typed: "091 23 45 67" (with country) or "+374 91 234567"
      phone: z
        .string({ error: 'Phone number is required' })
        .trim()
        .min(1, 'Phone number is required')
        .max(32),
      // ISO code of the country picked in the form ("AM", "US"); needed
      // for a local number, ignored when the number starts with +
      country: z.string().trim().toUpperCase().length(2).optional(),
    })
    // one stored form per number (E.164: "+37491234567"), whatever was typed,
    // so the same number can't be registered twice and search can find it
    .transform(({ country, phone, ...rest }, ctx) => {
      const parsed = parsePhoneNumberFromString(phone, country as CountryCode);
      if (!parsed?.isValid()) {
        ctx.addIssue({
          code: 'custom',
          path: ['phone'],
          message: 'Invalid phone number',
        });
        return z.NEVER;
      }
      return { ...rest, phone: parsed.number };
    }),
});

// PATCH /auth/me: what the user chose on the welcome screen
export const updateMeSchema = z.object({
  body: z.object({
    displayName: z
      .string({ error: 'Name is required' })
      .trim()
      .min(1, 'Name is required')
      .max(32, 'At most 32 characters'),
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
