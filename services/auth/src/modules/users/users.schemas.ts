import { z } from 'zod';
import {
  usernameField,
  phoneFields,
  normalizePhone,
} from '../../utils/fields.js';
import { BIRTH_YEAR_MIN, VISIBILITY_VALUES } from './users.constants.js';

// A birthday like Telegram's: day and month, the year optional. Sent
// together as one object, so a day can't be saved without its month.
// The day must exist in that month: no Feb 30, no Feb 29 in 2023 (without
// a year Feb 29 is fine). With a year it can't be in the future
const birthdaySchema = z
  .object({
    day: z.int().min(1).max(31),
    month: z.int().min(1).max(12),
    year: z.int().min(BIRTH_YEAR_MIN).optional(),
  })
  .refine(({ day, month, year }) => day <= daysInMonth(month, year), {
    message: "This date doesn't exist",
    path: ['day'],
  })
  .refine(
    ({ day, month, year }) =>
      year === undefined || Date.UTC(year, month - 1, day) <= Date.now(),
    { message: "A birthday can't be in the future", path: ['year'] },
  );

// days in a month (1-12); no year: as in a leap year, so Feb 29 is allowed
function daysInMonth(month: number, year = 2000) {
  // day 0 of the next month = the last day of this one
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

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
      // Privacy: who sees your phone number in your contact info
      phoneVisibility: z.enum(VISIBILITY_VALUES).optional(),
      // Settings → Profile: { day, month, year? }, or null to remove it
      birthday: birthdaySchema.nullable().optional(),
      // Privacy: who sees your birthday in your contact info
      birthdayVisibility: z.enum(VISIBILITY_VALUES).optional(),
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
