import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { AppError } from '../../utils/AppError.js';
import type { RegisterInput } from './auth.schemas.js';

// checks whether i am trying to insert already existed data
function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}

export async function registerUser(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    const [user] = await db
      .insert(users)
      .values({
        username: input.username,
        displayName: input.displayName,
        passwordHash,
      })
      .returning({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
      });
    return user;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError('Username already taken', 409);
    }
    throw error;
  }
}
