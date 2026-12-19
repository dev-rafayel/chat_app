import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { AppError } from '@chat/shared/http';
import { db, type Tx } from '../../db/client.js';
import { emailVerifications, users } from '../../db/schema.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import {
  ACTIVATION_RESEND_COOLDOWN_MS,
  ACTIVATION_TTL_MS,
  INVALID_ACTIVATION_LINK,
} from './activation.constants.js';
import { issueTokens, hashToken } from '../auth/auth.tokens.js';
import { sendActivationEmail } from '../../utils/email.js';

// Creates a single-use activation token and returns the link to email
export async function createActivationLink(
  tx: Tx,
  userId: string,
): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');

  await tx.insert(emailVerifications).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ACTIVATION_TTL_MS),
  });

  // a page of the web app, not an API route: mail scanners open links in
  // emails, so a GET must not activate anything. The page POSTs the token.
  const url = new URL('/activate', env.APP_URL);
  url.searchParams.set('token', token);
  return url.toString();
}

// POST /auth/activate: the token from the link -> account activated and signed
// in (the same result as a login). One transaction: the token is used up and
// the account activated together, or neither.
export async function activateAccount(token: string) {
  const user = await db.transaction(async (tx) => {
    // use the token up in the same statement that checks it: two clicks at
    // once can't both pass (the second finds used_at already set)
    const [verification] = await tx
      .update(emailVerifications)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerifications.tokenHash, hashToken(token)),
          isNull(emailVerifications.usedAt),
          gt(emailVerifications.expiresAt, new Date()),
        ),
      )
      .returning({ userId: emailVerifications.userId });

    // unknown, already used and expired all look the same from outside
    if (!verification) {
      throw new AppError(INVALID_ACTIVATION_LINK, 400);
    }

    const [user] = await tx
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(and(eq(users.id, verification.userId), isNull(users.deletedAt)))
      .returning();

    if (!user) {
      throw new AppError(INVALID_ACTIVATION_LINK, 400);
    }

    // its other links (from earlier resends) are no longer needed
    await tx
      .delete(emailVerifications)
      .where(
        and(
          eq(emailVerifications.userId, user.id),
          isNull(emailVerifications.usedAt),
        ),
      );

    return user;
  });

  return issueTokens(user);
}

// POST /auth/resend-activation: a new link for an account that isn't
// activated yet. Returns nothing on purpose: the router answers the same
// whether the email exists, is already activated, or nothing was sent.
export async function resendActivation(email: string): Promise<void> {
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(
      and(
        sql`lower(${users.email}) = lower(${email})`,
        isNull(users.deletedAt),
        isNull(users.emailVerifiedAt),
      ),
    );
  if (!user) {
    // unknown email or already activated: nothing to send (and the answer
    // stays the same, so this is only visible here)
    logger.debug('activation resend: no unactivated account');
    return;
  }

  // at most one email per cooldown per account (stops mailbox flooding)
  const [latest] = await db
    .select({ createdAt: emailVerifications.createdAt })
    .from(emailVerifications)
    .where(eq(emailVerifications.userId, user.id))
    .orderBy(desc(emailVerifications.createdAt))
    .limit(1);
  if (
    latest &&
    Date.now() - latest.createdAt.getTime() < ACTIVATION_RESEND_COOLDOWN_MS
  ) {
    logger.info({ userId: user.id }, 'activation resend skipped: cooldown');
    return;
  }

  // only the newest link works: the old ones are removed with the new one
  const link = await db.transaction(async (tx) => {
    await tx
      .delete(emailVerifications)
      .where(eq(emailVerifications.userId, user.id));
    return createActivationLink(tx, user.id);
  });

  try {
    await sendActivationEmail(user.email, link);
    logger.info({ userId: user.id }, 'activation email resent');
  } catch (err) {
    // logged, not reported: the answer must not depend on the account
    logger.error({ err, userId: user.id }, 'activation email resend failed');
  }
}
