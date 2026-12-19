import { z } from 'zod';
import {
  usernameField,
  phoneFields,
  normalizePhone,
} from '../../utils/fields.js';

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
export type UpdateMeInput = z.infer<typeof updateMeSchema>['body'];

// DELETE /auth/me: the password proves it's really them
export const deleteMeSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Password is required'),
  }),
});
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
