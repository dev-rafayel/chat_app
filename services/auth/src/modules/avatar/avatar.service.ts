import { fileURLToPath } from 'node:url';
import { and, eq, isNull } from 'drizzle-orm';
import { AppError, createImageStore } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { AVATAR_URL_PREFIX } from './avatar.constants.js';
import { publicUserFields } from '../../constants.js';

// services/auth/uploads/avatars (git-ignored)
export const avatarStore = createImageStore({
  dir: fileURLToPath(new URL('../../../../uploads/avatars/', import.meta.url)),
  urlPrefix: AVATAR_URL_PREFIX,
  onRemoveError: (err, file) =>
    logger.warn({ err, file }, 'old avatar not deleted'),
});

// Points the user at the new photo (or none), then deletes the old file.
// The row is locked (FOR UPDATE), so two uploads at once can't both think
// the same file is "the old one" and leave one behind
async function replaceAvatar(userId: string, avatarUrl: string | null) {
  const { user, oldUrl } = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ avatarUrl: users.avatarUrl })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .for('update');
    if (!current) throw new AppError('User not found', 404);

    const [user] = await tx
      .update(users)
      .set({ avatarUrl, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning(publicUserFields);
    return { user: user!, oldUrl: current.avatarUrl };
  });

  await avatarStore.remove(oldUrl);
  return user;
}

export async function setAvatar(userId: string, data: unknown) {
  const url = await avatarStore.save(userId, data);
  try {
    return await replaceAvatar(userId, url);
  } catch (err) {
    await avatarStore.remove(url); // the DB never pointed at it
    throw err;
  }
}

export async function removeAvatar(userId: string) {
  return replaceAvatar(userId, null);
}
