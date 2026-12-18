import {
  CHAT_MESSAGES_TOPIC,
  chatMessagesKafkaEventSchema,
} from '@chat/shared';
import type { KafkaMessage } from 'kafkajs';
import type { Notification } from '../../db/schema.js';
import { publishToUserSafe } from '../../utils/deliver.js';
import { consumer } from '../../utils/kafka.js';
import { logger } from '../../utils/logger.js';
import { RETRY_START_MS } from './notifications.constants.js';
import { toAppNotification } from './notifications.mapper.js';
import {
  addMessageNotification,
  countUnread,
  markConversationRead,
  removeConversationNotifications,
  removeMessageNotification,
  removeReactionNotification,
  setReactionNotification,
} from './notifications.service.js';

let stopped = false; // set by stopConsumer(): no more restarts after it

// kafkajs restarts the consumer by itself after errors it can retry
// (restart: true). After the others it stops for good: log it and start
// again ourselves. Registered once, here, not in startConsumer (it reruns).
consumer.on(consumer.events.CRASH, ({ payload }) => {
  logger.error(
    { err: payload.error, restart: payload.restart },
    'consumer crashed',
  );
  if (!payload.restart && !stopped) {
    void consumer
      .disconnect()
      .catch(() => {})
      .then(() => setTimeout(startConsumer, RETRY_START_MS));
  }
});

// On shutdown: leave the Kafka group now, and don't start again after it
export async function stopConsumer(): Promise<void> {
  stopped = true;
  await consumer.disconnect();
}

// Reads chat.messages and turns events into notifications.
// If Kafka isn't up yet, tries again every RETRY_START_MS.
export async function startConsumer(): Promise<void> {
  if (stopped) return; // a retry timer that fired during shutdown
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
    if (added.length === 0) {
      // the same event a 2nd time (the rows already exist), or everyone
      // muted the chat
      logger.debug(
        { messageId: event.messageId },
        'no new notifications, skipped',
      );
      return;
    }
    // one per recipient: each gets the bell on their own sockets
    for (const row of added) {
      logger.info(
        {
          notificationId: row.id,
          userId: row.userId,
          messageId: row.messageId,
        },
        'notification created',
      );
      await sendLiveBell(row);
    }
  } else if (event.type === 'conversation.read') {
    const marked = await markConversationRead(event);
    // most chat opens have no unread notification: nothing to send
    if (marked === 0) return;
    const unreadCount = await countUnread(event.userId);
    logger.info(
      {
        userId: event.userId,
        conversationId: event.conversationId,
        marked,
      },
      'notifications read (chat opened)',
    );
    await publishToUserSafe(event.userId, {
      type: 'notification.chat_read',
      conversationId: event.conversationId,
      upToMessageId: event.messageId,
      unreadCount,
    });
  } else if (event.type === 'message.deleted') {
    const removed = await removeMessageNotification(event);
    if (removed.length === 0) {
      // no notification for it (or this delete event came twice)
      logger.debug({ messageId: event.messageId }, 'nothing to remove');
      return;
    }
    await sendRemoved(removed);
  } else if (event.type === 'message.reaction_set') {
    const { removed, added } = await setReactionNotification(event);
    if (!added) {
      // the same event a 2nd time, or the author turned these off
      logger.debug(
        { messageId: event.messageId },
        'no reaction notification, skipped',
      );
      return;
    }
    // the old emoji's notification first, so clients never show both
    if (removed) await sendRemoved([removed]);
    logger.info(
      {
        notificationId: added.id,
        userId: added.userId,
        messageId: added.messageId,
      },
      'reaction notification created',
    );
    await sendLiveBell(added);
  } else if (event.type === 'message.reaction_removed') {
    const removed = await removeReactionNotification(event);
    if (removed.length === 0) {
      // no notification for it (or this event came twice)
      logger.debug({ messageId: event.messageId }, 'nothing to remove');
      return;
    }
    await sendRemoved(removed);
  } else if (event.type === 'conversation.deleted') {
    const removed = await removeConversationNotifications(event);
    if (removed.length === 0) {
      // none left for it (or this event came twice)
      logger.debug(
        { conversationId: event.conversationId },
        'nothing to remove',
      );
      return;
    }
    await sendRemoved(removed);
  } else {
    // a new event type in the shared union that isn't handled above is a
    // type error here, instead of falling into another branch by mistake
    const unhandled: never = event;
    // only the type: the event may carry message text
    const { type } = unhandled as { type: string };
    logger.warn({ type }, 'unknown event type, skipped');
  }
}

// logs and tells the owners' open tabs about removed notifications
async function sendRemoved(rows: Notification[]): Promise<void> {
  for (const row of rows) {
    logger.info(
      {
        notificationId: row.id,
        userId: row.userId,
        messageId: row.messageId,
      },
      'notification removed',
    );
    await sendBellRemoved(row);
  }
}

// Live bell updates for the recipient's open tabs (publish failures are only
// logged: throwing would re-read the event, but the 2nd insert / delete
// does nothing, so nothing would be sent anyway)
function sendLiveBell(row: Notification): Promise<void> {
  return publishToUserSafe(row.userId, {
    type: 'notification.new',
    notification: toAppNotification(row),
  });
}

function sendBellRemoved(row: Notification): Promise<void> {
  return publishToUserSafe(row.userId, {
    type: 'notification.removed',
    notificationId: row.id,
    wasUnread: row.readAt === null,
  });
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
