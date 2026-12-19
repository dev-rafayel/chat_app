import { useRef, useState } from 'react';
import { detectCountry, formatPhone, splitCallingCode } from '@/lib/auth/phone';
import { styles } from './styles';
import type { PhoneFieldProps } from './types';

// "AM" -> 🇦🇲: a flag emoji is the country's two letters written with the
// "regional indicator" symbols (A = U+1F1E6 … Z = U+1F1FF)
function flagOf(country: string) {
  return String.fromCodePoint(
    ...[...country].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
  );
}

// what the parent gets: one string, "+374 91 234567" ("" when empty)
function joinPhone(code: string, number: string) {
  if (!code) return '';
  return number.trim() ? `+${code} ${number.trim()}` : `+${code}`;
}

// starting value from the parent: "+374 91 234567" -> "374" + "91 234567"
function splitPhone(phone: string) {
  const split = splitCallingCode(phone);
  if (!split) return { code: phone.replace(/\D/g, '').slice(0, 3), number: '' };
  const afterCode = phone.replace(/^\s*\+?\s*/, '').slice(split.code.length);
  return { code: split.code, number: afterCode.trim() };
}

// Two inputs in one box: [🇦🇲 +374 | 91 234567].
// Typing the code shows its flag, and as soon as the code is complete the
// cursor jumps to the number. Backspace in an empty number goes back to the
// code. Pasting a whole "+374 91 234567" into either one is split correctly.
// The parent only sees the joined string; `phone` is read once, at mount.
export function PhoneField({
  id = 'phone',
  phone,
  onPhoneChange,
  hint = 'Others can find you by this number',
  error,
  autoFocus,
}: PhoneFieldProps) {
  const [initial] = useState(() => splitPhone(phone));
  const [code, setCode] = useState(initial.code);
  const [number, setNumber] = useState(initial.number);
  const codeRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);

  // no flag until the code is complete
  const country = splitCallingCode(code)
    ? detectCountry(joinPhone(code, number), '')
    : undefined;
  const message = error ?? hint;

  function update(nextCode: string, nextNumber: string) {
    setCode(nextCode);
    setNumber(nextNumber);
    onPhoneChange(joinPhone(nextCode, nextNumber));
  }

  // digits typed or pasted into the code box
  function handleCode(value: string) {
    const split = splitCallingCode(value);
    if (!split) {
      // still incomplete ("3", "37"); a code is never longer than 3 digits
      update(value.replace(/\D/g, '').slice(0, 3), number);
      return;
    }
    // complete: whatever came after it (a paste, one extra key) is the number
    update(split.code, split.rest ? split.rest + number : number);
    numberRef.current?.focus();
  }

  function handleNumber(value: string) {
    // a whole international number pasted here: split it up
    if (value.trim().startsWith('+')) {
      handleCode(value);
      return;
    }
    update(code, value);
  }

  // tidy the number once typing is done: "91234567" -> "91 234567"
  function handleNumberBlur() {
    if (!code || !number.trim()) return;
    const formatted = formatPhone(joinPhone(code, number), '');
    const prefix = `+${code} `;
    if (formatted.startsWith(prefix)) update(code, formatted.slice(prefix.length));
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Phone number
      </label>
      <div
        className={`flex h-11 items-center rounded-lg border px-3 focus-within:ring-2 ${
          error
            ? 'border-red-400 focus-within:ring-red-100'
            : 'border-zinc-300 focus-within:border-indigo-600 focus-within:ring-indigo-100'
        }`}
      >
        <span
          className="mr-2 flex w-6 shrink-0 justify-center text-xl leading-none"
          aria-hidden="true"
        >
          {country ? (
            // key: a new country remounts it, replaying the pop
            <span key={country} className="welcome-pop inline-block">
              {flagOf(country)}
            </span>
          ) : (
            <GlobeIcon />
          )}
        </span>

        {/* section 1: the code; the "+" is fixed text, not typed */}
        <span className="text-sm text-zinc-500" aria-hidden="true">
          +
        </span>
        <input
          ref={codeRef}
          id={`${id}-code`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-country-code"
          aria-label="Country code"
          autoFocus={autoFocus}
          placeholder="374"
          value={code}
          onChange={(e) => handleCode(e.target.value)}
          className="h-full w-10 shrink-0 bg-transparent text-sm outline-none"
        />

        <span className="mx-2 h-5 w-px shrink-0 bg-zinc-300" aria-hidden="true" />

        {/* section 2: the number itself */}
        <input
          ref={numberRef}
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          required
          maxLength={24}
          placeholder="Phone"
          value={number}
          onChange={(e) => handleNumber(e.target.value)}
          onKeyDown={(e) => {
            // backspace with nothing left: back to the code
            if (e.key === 'Backspace' && number === '') {
              e.preventDefault();
              codeRef.current?.focus();
            }
          }}
          onBlur={handleNumberBlur}
          aria-describedby={`${id}-msg`}
          aria-invalid={error ? true : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      <p id={`${id}-msg`} className={error ? styles.fieldError : styles.hint}>
        {message}
      </p>
    </div>
  );
}

// shown until the code is complete enough to name a country
function GlobeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 text-zinc-400"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}
