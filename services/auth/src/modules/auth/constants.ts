import { users } from '../../db/schema.js';

export const DAY_MS = 24 * 60 * 60 * 1000;

// password reset codes
export const RESET_CODE_TTL_MS = 3 * 60 * 1000; // a code works for 3 minutes
export const MAX_RESET_ATTEMPTS = 3;
export const RESEND_COOLDOWN_MS = 120 * 1000; // min. time between two codes for one user
export const INVALID_CODE = 'Invalid or expired code';

export const publicUserFields = {
  id: users.id,
  username: users.username,
  email: users.email,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  createdAt: users.createdAt,
};

export const searchUserFields = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};
