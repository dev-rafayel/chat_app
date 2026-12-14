import { and, desc, eq } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db } from '../../db/client.js';
import { favorites } from '../../db/schema.js';

// The user ids in my favorites, newest first
export async function listFavorites(myId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: favorites.favoriteUserId })
    .from(favorites)
    .where(eq(favorites.userId, myId))
    .orderBy(desc(favorites.createdAt));
  return rows.map((r) => r.userId);
}

// Already a favorite: nothing changes (so a double click is fine)
export async function addFavorite(myId: string, userId: string) {
  if (myId === userId) {
    throw new AppError("You can't add yourself to favorites", 400);
  }
  await db
    .insert(favorites)
    .values({ userId: myId, favoriteUserId: userId })
    .onConflictDoNothing();
}

// Not a favorite: nothing changes
export async function removeFavorite(myId: string, userId: string) {
  await db
    .delete(favorites)
    .where(
      and(eq(favorites.userId, myId), eq(favorites.favoriteUserId, userId)),
    );
}
