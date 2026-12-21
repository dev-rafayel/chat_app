import { users } from './db/schema.js';

// Constants used by several modules (the ones only one module uses are in
// its own <module>.constants.ts)

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

// register: which unique rule a duplicate broke (the index name) -> the message
export const DUPLICATE_MESSAGES: Record<string, string> = {
  users_email_lower_idx: 'Email already registered',
  users_phone_idx: 'Phone number already registered',
  users_username_lower_idx: 'Username already taken',
};

// change password / delete account: a 400, not 401 (a 401 makes the web
// app refresh and log out)
export const WRONG_CURRENT_PASSWORD = 'Current password is wrong';

// a reset or phone-change code that's wrong, used up, or expired
export const INVALID_CODE = 'Invalid or expired code';

export const publicUserFields = {
  id: users.id,
  username: users.username,
  email: users.email,
  phone: users.phone,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  showOnline: users.showOnline, // your own privacy setting
  phoneVisibility: users.phoneVisibility, // who sees your number (Privacy)
  // your birthday (all null = not set; birthYear null = no year)
  birthDay: users.birthDay,
  birthMonth: users.birthMonth,
  birthYear: users.birthYear,
  birthdayVisibility: users.birthdayVisibility, // who sees it (Privacy)
  createdAt: users.createdAt,
};
