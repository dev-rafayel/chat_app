import { AppError } from '@chat/shared/http';
import { DUPLICATE_MESSAGES } from '../constants.js';

// A unique column (email, username, phone) already taken -> a 409 that says which

// a unique rule was broken (register, PATCH /me): 409 saying which one
export function throwIfDuplicate(error: unknown): void {
  if (!isUniqueViolation(error)) return;
  const err = error as {
    constraint?: string;
    cause?: { constraint?: string };
  };
  const constraint = err.constraint ?? err.cause?.constraint ?? '';
  throw new AppError(
    DUPLICATE_MESSAGES[constraint] ?? 'Account already exists',
    409,
  );
}
// helper functions
// checks whether i am trying to insert already existed data
export function isUniqueViolation(error: unknown): boolean {
  const err = error as { code?: string; cause?: { code?: string } };
  return err?.code === '23505' || err?.cause?.code === '23505';
}
