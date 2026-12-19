import { and, desc, eq, isNull, lt, ne, sql } from 'drizzle-orm';
import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { passwordResetCodes, refreshTokens, users } from '../../db/schema.js';
import { AppError } from '@chat/shared/http';
import { getUserByEmail } from '../users/users.service.js';
import {
  MAX_RESET_ATTEMPTS,
  RESET_CODE_TTL_MS,
  RESEND_COOLDOWN_MS,
  WRONG_CURRENT_PASSWORD,
} from './password.constants.js';
import { INVALID_CODE } from '../../constants.js';
import { sendPasswordResetEmail } from '../../utils/email.js';
import {
  generateCode,
  hashCode,
  hashesEqual,
  hashPassword,
} from '../../utils/crypto.js';
import type {
  ChangePasswordInput,
  ResetPasswordInput,
} from './password.schemas.js';
import { hashToken } from '../auth/auth.tokens.js';
import { logger } from '../../utils/logger.js';

// requests a code
export async function requestPasswordResetCode(email: string) {
  const user = await getUserByEmail(email);

  const response = {
    message: 'If an account exists for this email, a code has been sent',
    resendAfterSeconds: RESEND_COOLDOWN_MS / 1000,
  };

  if (!user) return response;

  const [latest] = await db
    .select({ createdAt: passwordResetCodes.createdAt })
    .from(passwordResetCodes)
    .where(eq(passwordResetCodes.userId, user.id))
    .orderBy(desc(passwordResetCodes.createdAt))
    .limit(1);

  if (latest && Date.now() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    return response;
  }

  const code = generateCode();

  // only the newest code should work, therefore remove older ones
  await db
    .delete(passwordResetCodes)
    .where(eq(passwordResetCodes.userId, user.id));

  const [row] = await db
    .insert(passwordResetCodes)
    .values({
      userId: user.id,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + RESET_CODE_TTL_MS),
    })
    .returning({ id: passwordResetCodes.id });

  try {
    await sendPasswordResetEmail(user.email, code);
  } catch (err) {
    logger.error({ err, userId: user.id }, 'password reset email failed');
    // the user never got this code, so don't keep it
    await db
      .delete(passwordResetCodes)
      .where(eq(passwordResetCodes.id, row!.id));
    throw new AppError('Could not send email, try again later', 502);
  }

  return response;
}

// Shared check used by both verify and reset: finds the user's current code and
// makes sure it's correct, not expired, not used, and under the attempt limit.
// A wrong guess counts as an attempt. Returns the user and the code row.
async function checkResetCode(email: string, code: string) {
  const user = await getUserByEmail(email);
  if (!user) throw new AppError(INVALID_CODE, 400); // same message: don't leak

  // the user's current (unused) code
  const [reset] = await db
    .select()
    .from(passwordResetCodes)
    .where(
      and(
        eq(passwordResetCodes.userId, user.id),
        isNull(passwordResetCodes.usedAt),
      ),
    )
    .orderBy(desc(passwordResetCodes.createdAt))
    .limit(1);

  if (!reset || reset.expiresAt <= new Date()) {
    throw new AppError(INVALID_CODE, 400);
  }

  // Claim one attempt BEFORE comparing, in a single statement: the database
  // runs these one at a time, so of N parallel guesses only the first
  // MAX_RESET_ATTEMPTS get a row back. (Reading `attempts` and incrementing
  // in two steps let 30 parallel guesses through the check at once.)
  const [claimed] = await db
    .update(passwordResetCodes)
    .set({ attempts: sql`${passwordResetCodes.attempts} + 1` })
    .where(
      and(
        eq(passwordResetCodes.id, reset.id),
        lt(passwordResetCodes.attempts, MAX_RESET_ATTEMPTS),
      ),
    )
    .returning({ id: passwordResetCodes.id });

  if (!claimed) {
    throw new AppError('Too many attempts, request a new code', 429);
  }

  if (!hashesEqual(hashCode(code), reset.codeHash)) {
    throw new AppError(INVALID_CODE, 400); // the claimed attempt stays used
  }

  // correct code: give the attempt back, so verify (step 2) + reset (step 3)
  // don't eat into the budget for wrong guesses
  await db
    .update(passwordResetCodes)
    .set({ attempts: sql`${passwordResetCodes.attempts} - 1` })
    .where(eq(passwordResetCodes.id, reset.id));

  return { user, reset };
}

// Step 2 (UI: "enter code"): only checks the code, doesn't use it up,
// so the UI can move on to the "new password" screen.
export async function verifyResetCode(email: string, code: string) {
  await checkResetCode(email, code);
  return { message: 'Code is valid' };
}

// Step 3 (UI: "new password"): checks the code AGAIN (never trust that the
// client did step 2), then saves the password and uses the code up.
export async function resetPasswordWithCode(input: ResetPasswordInput) {
  const { user, reset } = await checkResetCode(input.email, input.code);

  const passwordHash = await hashPassword(input.newPassword);

  // all-or-nothing: either everything below happens, or nothing does
  await db.transaction(async (tx) => {
    // mark the code used
    const [used] = await tx
      .update(passwordResetCodes)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetCodes.id, reset.id),
          isNull(passwordResetCodes.usedAt),
        ),
      )
      .returning({ id: passwordResetCodes.id });

    if (!used) throw new AppError(INVALID_CODE, 400);

    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    // log out from every device
    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(refreshTokens.userId, user.id), isNull(refreshTokens.revokedAt)),
      );
  });

  return { message: 'Password has been updated' };
}

// Logged in: the current password proves it's really them (not someone at
// an unlocked computer). Every OTHER session is logged out; this one stays.
// currentRawToken: this browser's refresh cookie (undefined = log out all).
export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  currentRawToken: string | undefined,
) {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));

  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError(WRONG_CURRENT_PASSWORD, 400);
  }

  const passwordHash = await hashPassword(input.newPassword);
  const currentHash = currentRawToken ? hashToken(currentRawToken) : null;

  // both or neither: a new password with old sessions still open is unsafe
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    await tx
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          isNull(refreshTokens.revokedAt),
          currentHash ? ne(refreshTokens.tokenHash, currentHash) : undefined,
        ),
      );
  });
}
