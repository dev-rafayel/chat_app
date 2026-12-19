import { users } from '../../db/schema.js';

// Constants used only by the users module

// find-by-phone: no activated account has this number
export const PHONE_NOT_FOUND = 'No one with this number uses the app';
export const searchUserFields = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
};
