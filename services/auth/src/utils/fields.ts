import { z } from 'zod';
import { toE164 } from './phone.js';

// zod fields the schemas of several modules use

// A phone number as the forms send it (register, "New chat"): the number as
// typed ("091 23 45 67" or "+374 91 234567") and the picked country's ISO
// code ("AM"), needed for a local number, ignored when it starts with +.
export const phoneFields = {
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
export function normalizePhone<T extends { phone: string; country?: string }>(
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
export const usernameField = z
  .string()
  .regex(/^[A-Za-z0-9_]{3,32}$/, '3-32 letters, digits or _');
