import type { BirthdayFields } from '@/lib/types';

// Birthdays, like Telegram's: day and month, the year optional

// days in a month (1-12); no year: as in a leap year, so Feb 29 is allowed.
// Same rule as the server's check
export function daysInMonth(month: number, year?: number) {
  // day 0 of the next month = the last day of this one
  return new Date(Date.UTC(year ?? 2000, month, 0)).getUTCDate();
}

// how old someone born on that day is today
export function ageOn(today: Date, day: number, month: number, year: number) {
  const age = today.getFullYear() - year;
  // the birthday hasn't come yet this year: one less
  const before =
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day);
  return before ? age - 1 : age;
}

// "March 14, 1998 (28 years old)", "March 14" (no year), or null (not set
// / hidden). In the viewer's language
export function formatBirthday(
  { birthDay, birthMonth, birthYear }: BirthdayFields,
  today = new Date(),
): string | null {
  if (!birthDay || !birthMonth) return null;
  // noon UTC: the same calendar day in every time zone
  const date = new Date(
    Date.UTC(birthYear ?? 2000, birthMonth - 1, birthDay, 12),
  );
  const text = date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    ...(birthYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
  if (!birthYear) return text;
  const age = ageOn(today, birthDay, birthMonth, birthYear);
  return `${text} (${age} ${age === 1 ? 'year' : 'years'} old)`;
}
