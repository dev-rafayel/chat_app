import { useMemo, useSyncExternalStore } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js';
import { detectCountry, formatPhone } from '@/lib/phone';
import { styles } from './styles';
import type { PhoneFieldProps } from './types';

// true in the browser, false while the server renders (no subscription:
// it never changes after the first client render)
const noSubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

// Every country libphonenumber knows, as "Armenia (+374)", sorted by name.
// Names come from Intl, so no list to maintain. Built in the BROWSER only:
// the server (Node) has its own Intl data ("Türkiye" vs "Turkey", other sort
// order), so its HTML wouldn't match the browser's: a hydration error.
// On the server, only the selected country is rendered.
function useCountryOptions(selected: string) {
  const isClient = useIsClient();
  return useMemo(() => {
    if (!isClient) {
      return [{ code: selected, label: selected }];
    }
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    return getCountries()
      .map((code) => ({
        code,
        label: `${names.of(code) ?? code} (+${getCountryCallingCode(code)})`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [isClient, selected]);
}

// Country + number. The number can be local ("091 23 45 67", read with the
// picked country) or international ("+1 415 555 2671"): then the country is
// picked from the code as you type, and the server ignores it anyway.
// The server turns either into one form, e.g. +37491234567.
export function PhoneField({
  id = 'phone',
  country,
  onCountryChange,
  phone,
  onPhoneChange,
  hint = 'Others can find you by this number',
  error,
  autoFocus,
}: PhoneFieldProps) {
  const countries = useCountryOptions(country);
  const message = error ?? hint;

  function handlePhoneChange(value: string) {
    onPhoneChange(value);
    const detected = detectCountry(value, country);
    if (detected && detected !== country) onCountryChange(detected);
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Phone number
      </label>
      <div className="flex gap-2">
        <select
          aria-label="Country"
          value={country}
          onChange={(e) => onCountryChange(e.target.value)}
          className={styles.select}
        >
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          autoComplete="tel"
          required
          autoFocus={autoFocus}
          maxLength={32}
          value={phone}
          onChange={(e) => handlePhoneChange(e.target.value)}
          // tidy it once typing is done ("091234567" -> "091 234567")
          onBlur={() => phone.trim() && onPhoneChange(formatPhone(phone, country))}
          aria-describedby={`${id}-msg`}
          aria-invalid={error ? true : undefined}
          className={`${styles.input} min-w-0 flex-1`}
        />
      </div>
      <p id={`${id}-msg`} className={error ? styles.fieldError : styles.hint}>
        {message}
      </p>
    </div>
  );
}
