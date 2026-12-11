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

function digits(value: string): string {
  return value.replace(/\D/g, '');
}

function isCountry(code: string): code is CountryCode {
  return (getCountries() as string[]).includes(code);
}
