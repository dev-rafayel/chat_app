import { randomUUID } from 'node:crypto';
import {
  EVENT_PREVIEW_MAX,
  type MessageCreatedKafkaEvent,
  type MessageDeletedKafkaEvent,
  type ConversationReadKafkaEvent,
} from '@chat/shared';
import type { Message } from '../../db/schema.js';

// Kafka events about messages (they go into the outbox)

export function messageCreatedEvent(
  message: Message,
  recipientId: string,
): MessageCreatedKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'message.created',
    occurredAt: message.createdAt.toISOString(),
    conversationId: message.conversationId,
    messageId: message.id,
    authorId: message.authorId,
    recipientId,
    preview: toPreview(message.body),
  };
}

export function messageDeletedEvent(
  conversationId: string,
  messageId: string,
): MessageDeletedKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'message.deleted',
    occurredAt: new Date().toISOString(),
    conversationId,
    messageId,
  };
}

// userId read the chat up to messageId
export function conversationReadEvent(
  userId: string,
  conversationId: string,
  messageId: string,
): ConversationReadKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'conversation.read',
    occurredAt: new Date().toISOString(),
    conversationId,
    userId,
    messageId,
  };
}

// The first EVENT_PREVIEW_MAX characters. If the cut lands in the middle of
// an emoji (2 UTF-16 units), drop its first half: Postgres jsonb rejects it.
function toPreview(body: string): string {
  const cut = body.slice(0, EVENT_PREVIEW_MAX);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}
