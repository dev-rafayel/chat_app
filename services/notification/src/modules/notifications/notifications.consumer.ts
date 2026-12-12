import {
  CHAT_MESSAGES_TOPIC,
  chatMessagesKafkaEventSchema,
} from '@chat/shared';
import type { KafkaMessage } from 'kafkajs';
import type { Notification } from '../../db/schema.js';
import { publishToUser } from '../../utils/deliver.js';
import { consumer } from '../../utils/kafka.js';
import { logger } from '../../utils/logger.js';
import { RETRY_START_MS } from './notifications.constants.js';
import { toAppNotification } from './notifications.mapper.js';
import {
  addMessageNotification,
  removeMessageNotification,
} from './notifications.service.js';

// Reads chat.messages and turns events into notifications.
// If Kafka isn't up yet, tries again every RETRY_START_MS.
export async function startConsumer(): Promise<void> {
  try {
    await consumer.connect();
    // fromBeginning: the 1st time this group runs, read events sent before
    // it existed too. After that Kafka continues from the saved offset.
    await consumer.subscribe({
      topic: CHAT_MESSAGES_TOPIC,
      fromBeginning: true,
    });
    // kafkajs saves the offset only after handleMessage finished. If it
    // throws (e.g. Postgres down), the event is read again: at-least-once.
    await consumer.run({
      eachMessage: ({ message }) => handleMessage(message),
    });
    logger.info({ topic: CHAT_MESSAGES_TOPIC }, 'consumer running');
  } catch (err) {
    logger.error({ err }, 'consumer start failed, retrying');
    await consumer.disconnect().catch(() => {});
    setTimeout(startConsumer, RETRY_START_MS);
  }
}

async function handleMessage(message: KafkaMessage): Promise<void> {
  const event = parseEvent(message);
  if (!event) return; // bad event: skip it, or it would be retried forever

  if (event.type === 'message.created') {
    const added = await addMessageNotification(event);
    logger.debug(
      { messageId: event.messageId, added: added !== null },
      'message.created',
    );
    if (added) await sendLiveBell(added);
  } else {
    const removed = await removeMessageNotification(event);
    logger.debug(
      { messageId: event.messageId, removed: removed.length },
      'message.deleted',
    );
    for (const row of removed) await sendBellRemoved(row);
  }
}

// Tells the recipient's open tabs. Only logged if it fails: the row is
// saved, so the bell still shows it after a reload. (Throwing would re-read
// the event, but the 2nd insert does nothing, so it wouldn't be sent anyway.)
async function sendLiveBell(row: Notification): Promise<void> {
  try {
    await publishToUser(row.userId, {
      type: 'notification.new',
      notification: toAppNotification(row),
    });
  } catch (err) {
    logger.error({ err, notificationId: row.id }, 'live bell failed');
  }
}

// Tells the recipient's open tabs to drop it. Only logged if it fails:
// the row is gone, so it's not in the bell after a reload either.
async function sendBellRemoved(row: Notification): Promise<void> {
  try {
    await publishToUser(row.userId, {
      type: 'notification.removed',
      notificationId: row.id,
      wasUnread: row.readAt === null,
    });
  } catch (err) {
    logger.error({ err, notificationId: row.id }, 'live bell remove failed');
  }
}

// bytes -> JSON -> checked event; null (and a warning) if it's not valid
function parseEvent(message: KafkaMessage) {
  const text = message.value?.toString() ?? '';
  try {
    const result = chatMessagesKafkaEventSchema.safeParse(JSON.parse(text));
    if (result.success) return result.data;
    logger.warn(
      { offset: message.offset, issues: result.error.issues },
      'invalid event, skipped',
    );
  } catch {
    logger.warn({ offset: message.offset }, 'event is not JSON, skipped');
  }
  return null;
}
