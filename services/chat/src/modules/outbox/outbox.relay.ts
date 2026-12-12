import { asc, inArray, isNull, lt, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { outbox } from '../../db/schema.js';
import { producer } from '../../utils/kafka.js';
import { logger } from '../../utils/logger.js';
import {
  CLEANUP_INTERVAL_MS,
  KEEP_SENT_MS,
  RELAY_INTERVAL_MS,
} from './outbox.constants.js';

// The relay: moves events from chat.outbox to Kafka, every RELAY_INTERVAL_MS.
// If a round fails, sent_at stays NULL and the next round sends them again.
export function startOutboxRelay(): void {
  setTimeout(runRound, 0);

  // now (dev restarts often, it might never reach 1 hour), then every hour
  void deleteOldSent();
  setInterval(deleteOldSent, CLEANUP_INTERVAL_MS);
}

// Sent rows are only kept for debugging; delete the ones sent over a day ago.
// Unsent rows (sent_at NULL) are never deleted: NULL < date is not true.
async function deleteOldSent(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - KEEP_SENT_MS);
    await db.delete(outbox).where(lt(outbox.sentAt, cutoff));
  } catch (err) {
    logger.error({ err }, 'outbox cleanup failed');
  }
}

async function runRound(): Promise<void> {
  try {
    await sendUnsent();
  } catch (err) {
    logger.error({ err }, 'outbox relay failed');
  }
  // plan the next round only now: two rounds never run at the same time
  setTimeout(runRound, RELAY_INTERVAL_MS);
}

async function sendUnsent(): Promise<void> {
  // 1. unsent events, oldest first
  const rows = await db
    .select()
    .from(outbox)
    .where(isNull(outbox.sentAt))
    .orderBy(asc(outbox.id));

  if (rows.length === 0) return;

  // 2. send them; resolves only after Kafka stored them, throws if not
  await producer.connect(); // does nothing if already connected
  await producer.sendBatch({
    topicMessages: rows.map((row) => ({
      topic: row.topic,
      messages: [{ key: row.key, value: JSON.stringify(row.payload) }],
    })),
  });

  // 3. mark them sent
  await db
    .update(outbox)
    .set({ sentAt: sql`now()` })
    .where(
      inArray(
        outbox.id,
        rows.map((row) => row.id),
      ),
    );
  logger.info(
    { count: rows.length, firstId: rows[0]!.id, lastId: rows.at(-1)!.id },
    'outbox events sent',
  );
}
