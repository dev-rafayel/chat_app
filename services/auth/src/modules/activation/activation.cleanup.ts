import { and, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { emailVerifications, users } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { ACTIVATION_CLEANUP_INTERVAL_MS, ACTIVATION_TTL_MS } from './activation.constants.js';

// Deletes accounts that were never activated and can't be anymore: older than
// the activation TTL, and no link of theirs still works. (A resend gives a new
// 24h link, so it keeps the account until that one expires too.)
// Their links go with them (onDelete: cascade), and their username, email and
// phone become free to register again.
export async function deleteUnactivatedAccounts(): Promise<void> {
  try {
    const deadline = new Date(Date.now() - ACTIVATION_TTL_MS);

    const deleted = await db
      .delete(users)
      .where(
        and(
          isNull(users.emailVerifiedAt),
          lt(users.createdAt, deadline),
          sql`NOT EXISTS (
            SELECT 1 FROM ${emailVerifications}
            WHERE ${emailVerifications.userId} = ${users.id}
              AND ${emailVerifications.usedAt} IS NULL
              AND ${emailVerifications.expiresAt} > now()
          )`,
        ),
      )
      .returning({ id: users.id });

    // links nobody can use anymore: used ones, and expired ones
    await db
      .delete(emailVerifications)
      .where(
        or(
          isNotNull(emailVerifications.usedAt),
          lt(emailVerifications.expiresAt, new Date()),
        ),
      );

    if (deleted.length > 0) {
      logger.info(
        { count: deleted.length, userIds: deleted.map((u) => u.id) },
        'deleted unactivated accounts',
      );
    }
  } catch (err) {
    // the next run tries again; never crash the service over cleanup
    logger.error({ err }, 'unactivated accounts cleanup failed');
  }
}

// Runs once at startup, then every hour. Safe with several auth instances:
// each run is one DELETE, and deleting twice changes nothing.
export function startActivationCleanup(): void {
  void deleteUnactivatedAccounts();
  setInterval(
    () => void deleteUnactivatedAccounts(),
    ACTIVATION_CLEANUP_INTERVAL_MS,
  ).unref(); // doesn't keep the process alive on shutdown
}
