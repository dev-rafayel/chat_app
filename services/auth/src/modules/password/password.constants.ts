// Constants used only by the password module

// password reset codes
export const RESET_CODE_TTL_MS = 3 * 60 * 1000; // a code works for 3 minutes
export const RESET_CODE_TTL_MINUTES = RESET_CODE_TTL_MS / 60_000; // for the email text
export const MAX_RESET_ATTEMPTS = 3;
export const RESEND_COOLDOWN_MS = 120 * 1000; // min. time between two codes for one user

// change-password: a 400, not 401 (a 401 makes the web app refresh/log out)
export const WRONG_CURRENT_PASSWORD = 'Current password is wrong';
