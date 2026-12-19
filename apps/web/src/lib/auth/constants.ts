// Constants used only by lib/auth
import {
  getCountries,
  getCountryCallingCode,
  type CountryCode,
} from 'libphonenumber-js';

// Several countries share some calling codes. While a number is too short to
// tell which one it is, pick the one most people mean.

export const MAIN_COUNTRY: Record<string, CountryCode> = {
  '1': 'US', // also Canada and ~20 Caribbean countries
  '7': 'RU', // also Kazakhstan
  '44': 'GB', // also Guernsey, Jersey, Isle of Man
};

// Every country calling code: "1", "7", "44", "374"…
export const CALLING_CODES = new Set(
  getCountries().map((c) => getCountryCallingCode(c)),
);
