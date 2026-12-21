import { users } from '../../db/schema.js';

// Constants used only by the users module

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
