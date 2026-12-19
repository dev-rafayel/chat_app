import { DAY_MS, HOUR_MS } from '../../constants.js';

// Constants used only by the activation module

// account activation: the emailed link works this long, and an account that
// isn't activated by then is deleted (see activation.cleanup.ts)
export const ACTIVATION_TTL_MS = DAY_MS;
export const ACTIVATION_TTL_HOURS = ACTIVATION_TTL_MS / HOUR_MS; // for the email text
// min. time between two activation emails for one account
export const ACTIVATION_RESEND_COOLDOWN_MS = 60 * 1000;
// how often unactivated accounts past their deadline are deleted
export const ACTIVATION_CLEANUP_INTERVAL_MS = HOUR_MS;
export const INVALID_ACTIVATION_LINK = 'Invalid or expired activation link';
// the same answer whether the email exists or not (nothing leaks)
export const RESEND_ACTIVATION_MESSAGE =
  'If that account exists and is not activated yet, we sent a new activation email';
