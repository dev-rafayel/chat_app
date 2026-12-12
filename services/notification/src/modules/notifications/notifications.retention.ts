import { lt, or } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { notifications } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import {
  KEEP_ANY_MS,
  KEEP_READ_MS,
  RETENTION_INTERVAL_MS,
} from './notifications.constants.js';

// Deletes old notifications once at start, then every RETENTION_INTERVAL_MS
export function startRetention(): void {
  void deleteOld();
  setInterval(deleteOld, RETENTION_INTERVAL_MS);
}

async function deleteOld(): Promise<void> {
  const now = Date.now();
  try {
    const result = await db
      .delete(notifications)
      .where(
        or(
          lt(notifications.readAt, new Date(now - KEEP_READ_MS)),
          lt(notifications.createdAt, new Date(now - KEEP_ANY_MS)),
        ),
      );
    if (result.rowCount) {
      logger.info({ deleted: result.rowCount }, 'old notifications deleted');
    }
  } catch (err) {
    // try again next time; nothing breaks if old rows stay a bit longer
    logger.error({ err }, 'notification retention failed');
  }
}
