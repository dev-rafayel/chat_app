import { z } from 'zod';
import { phoneFields, normalizePhone } from '../../utils/fields.js';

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
