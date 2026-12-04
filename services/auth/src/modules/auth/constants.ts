import { users } from '../../db/schema.js';

export const DAY_MS = 24 * 60 * 60 * 1000;

export const publicUserFields = {
  id: users.id,
  username: users.username,
  email: users.email,
  displayName: users.displayName,
  avatarUrl: users.avatarUrl,
  createdAt: users.createdAt,
};
