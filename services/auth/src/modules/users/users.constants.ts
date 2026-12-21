import { users } from '../../db/schema.js';

// Constants used only by the users module

// Privacy: who sees your phone number / birthday (same values as the
// users table's checks)
export const VISIBILITY_VALUES = ['everyone', 'nobody'] as const;

// the oldest birth year accepted (the web app's picker starts there too)
export const BIRTH_YEAR_MIN = 1900;

// find-by-phone: no activated account has this number
export const PHONE_NOT_FOUND = 'No one with this number uses the app';
// what anyone logged in may see about a person (contact info, chat list).
// Never email or phone here: those are private
export const searchUserFields = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};
