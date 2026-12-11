import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  type CountryCode,
} from 'libphonenumber-js';

// Several countries share some calling codes. While a number is too short to
// tell which one it is, pick the one most people mean.
const MAIN_COUNTRY: Record<string, CountryCode> = {
  '1': 'US', // also Canada and ~20 Caribbean countries
  '7': 'RU', // also Kazakhstan
  '44': 'GB', // also Guernsey, Jersey, Isle of Man
};

// The country a number typed with "+" belongs to, as far as it can be told
// yet ("+374" -> AM, "+1 416 555 2671" -> CA), or undefined (no "+", or the
// code isn't complete). While a shared code is still ambiguous, `current`
// is kept if it has that code: someone in Canada typing "+1" keeps Canada.
export function detectCountry(
  phone: string,
  current: string,
): CountryCode | undefined {
  if (!phone.trim().startsWith('+')) return undefined;

  const typed = new AsYouType();
  typed.input(phone);

  const exact = typed.getCountry();
  if (exact) return exact;

  const code = typed.getCallingCode();
  if (!code) return undefined; // "+3": no complete code yet

  if (isCountry(current) && getCountryCallingCode(current) === code) {
    return current;
  }
  return (
    MAIN_COUNTRY[code] ??
    getCountries().find((c) => getCountryCallingCode(c) === code)
  );
}

// "091234567" (AM) -> "091 234567", "+37491234567" -> "+374 91 234567".
// Done when the input loses focus, not on every key: reformatting while
// typing moves the cursor and fights with backspace.
export function formatPhone(phone: string, country: string): string {
  const intl = phone.trim().startsWith('+');
  const typed = new AsYouType(
    intl || !isCountry(country) ? undefined : country,
  );
  // anything but phone characters (letters…): leave it as typed, so nothing
  // the user wrote disappears; the server then says "Invalid phone number"
  if (!/^[\d\s+().-]*$/.test(phone)) return phone;

  const formatted = typed.input(phone.trim());
  // only spacing may change: if digits were dropped (e.g. too long), keep it
  return digits(formatted) === digits(phone) ? formatted : phone;
}

// Every country calling code: "1", "7", "44", "374"…
const CALLING_CODES = new Set(getCountries().map((c) => getCountryCallingCode(c)));

// Calling codes are "prefix-free": no code is the start of another (there's
// "1" so there's no "12…"; there's "374" so no "37" or "3"). So reading digits
// left to right, the first prefix that is a code IS the code, no guessing:
// "37491234567" -> { code: "374", rest: "91234567" }; "37" -> null (not yet).
export function splitCallingCode(
  value: string,
): { code: string; rest: string } | null {
  const all = digits(value);
  for (let len = 1; len <= 3 && len <= all.length; len++) {
    const code = all.slice(0, len);
    if (CALLING_CODES.has(code)) return { code, rest: all.slice(len) };
  }
  return null;
}

function digits(value: string): string {
  return value.replace(/\D/g, '');
}

function isCountry(code: string): code is CountryCode {
  return (getCountries() as string[]).includes(code);
}
