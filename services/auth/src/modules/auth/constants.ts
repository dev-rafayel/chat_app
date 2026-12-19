import { users } from '../../db/schema.js';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

// account activation: the emailed link works this long, and an account that
// isn't activated by then is deleted (see activation.cleanup.ts)
export const ACTIVATION_TTL_MS = DAY_MS;
export const ACTIVATION_TTL_HOURS = ACTIVATION_TTL_MS / HOUR_MS; // for the email text
// min. time between two activation emails for one account
export const ACTIVATION_RESEND_COOLDOWN_MS = 60 * 1000;
// how often unactivated accounts past their deadline are deleted
export const ACTIVATION_CLEANUP_INTERVAL_MS = HOUR_MS;
export const INVALID_ACTIVATION_LINK = 'Invalid or expired activation link';
export const ACCOUNT_NOT_ACTIVATED = 'Account not activated';
// in the 403's details, so the web app can offer "resend the email"
export const ACCOUNT_NOT_ACTIVATED_CODE = 'ACCOUNT_NOT_ACTIVATED';
// the same answer whether the email exists or not (nothing leaks)
export const RESEND_ACTIVATION_MESSAGE =
  'If that account exists and is not activated yet, we sent a new activation email';

// change-password: a 400, not 401 (a 401 makes the web app refresh/log out)
export const WRONG_CURRENT_PASSWORD = 'Current password is wrong';

// find-by-phone: no activated account has this number
export const PHONE_NOT_FOUND = 'No one with this number uses the app';

// register: which unique rule a duplicate broke (the index name) -> the message
export const DUPLICATE_MESSAGES: Record<string, string> = {
  users_email_lower_idx: 'Email already registered',
  users_phone_idx: 'Phone number already registered',
  users_username_lower_idx: 'Username already taken',
};

// password reset codes
export const RESET_CODE_TTL_MS = 3 * 60 * 1000; // a code works for 3 minutes
export const RESET_CODE_TTL_MINUTES = RESET_CODE_TTL_MS / 60_000; // for the email text
export const MAX_RESET_ATTEMPTS = 3;
export const RESEND_COOLDOWN_MS = 120 * 1000; // min. time between two codes for one user
export const INVALID_CODE = 'Invalid or expired code';

// changing your phone number: a code emailed to you (proves it's you)
export const PHONE_CODE_TTL_MS = 3 * 60 * 1000; // a code works for 3 minutes
export const PHONE_CODE_TTL_MINUTES = PHONE_CODE_TTL_MS / 60_000; // for the email text
export const PHONE_CODE_MAX_ATTEMPTS = 3; // wrong guesses before it's thrown away
export const PHONE_CODE_COOLDOWN_MS = 60 * 1000; // min. time between two emails
// at most this many code emails per user a day (no inbox flooding)
export const PHONE_CODES_PER_DAY = 5;
export const SAME_PHONE = "That's already your number";
export const PHONE_CODE_WAIT = 'Wait a moment before asking for another code';
export const PHONE_CODES_LIMIT = 'Too many codes today, try again tomorrow';
export const CODE_EMAIL_FAILED = 'Could not send email, try again later';

export const publicUserFields = {
  id: users.id,
  username: users.username,
  email: users.email,
  phone: users.phone,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  showOnline: users.showOnline, // your own privacy setting
  createdAt: users.createdAt,
};

export const searchUserFields = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};

// profile photos: served at /auth/avatars/<file> (see avatar.service.ts)
export const AVATAR_URL_PREFIX = '/auth/avatars/';
