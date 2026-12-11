import {
  CHAT_MESSAGES_TOPIC,
  chatMessagesKafkaEventSchema,
  type ChatMessagesKafkaEvent,
} from '@chat/shared';
import type { Tx } from '../../db/client.js';
import { outbox } from '../../db/schema.js';

// Saves an event for the relay to send to Kafka. Takes `tx` on purpose:
// it must be the same transaction as the change the event describes.
export async function addToOutbox(
  tx: Tx,
  event: ChatMessagesKafkaEvent,
): Promise<void> {
  // a wrong shape is our bug: fail here (rolls back) instead of in the consumer
  const payload = chatMessagesKafkaEventSchema.parse(event);

  await tx.insert(outbox).values({
    topic: CHAT_MESSAGES_TOPIC,
    key: payload.conversationId, // same chat -> same partition -> in order
    payload,
  });
}
