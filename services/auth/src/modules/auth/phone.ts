import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

export function toE164(phone: string, country?: string): string | null {
  const parsed = parsePhoneNumberFromString(phone, country as CountryCode);
  return parsed?.isValid() ? parsed.number : null;
}
