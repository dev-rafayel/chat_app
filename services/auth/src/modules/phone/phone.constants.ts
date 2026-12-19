// Constants used only by the phone module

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
