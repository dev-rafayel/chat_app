import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { AppError } from '../../utils/AppError.js';
import type { RegisterInput } from './auth.schemas.js';

export async function registerUser(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  // to be continued
}