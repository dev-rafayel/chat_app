import { randomUUID } from 'node:crypto';
import {
  EVENT_PREVIEW_MAX,
  type MessageCreatedKafkaEvent,
  type MessageDeletedKafkaEvent,
  type ConversationReadKafkaEvent,
  type ConversationDeletedKafkaEvent,
  type ReactionSetKafkaEvent,
  type ReactionRemovedKafkaEvent,
} from '@chat/shared';
import type { Message } from '../../db/schema.js';

// Kafka events about messages (they go into the outbox)

export function messageCreatedEvent(
  message: Message,
  recipientIds: string[],
  mutedIds: string[] = [],
  isGroup = false,
): MessageCreatedKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'message.created',
    occurredAt: message.createdAt.toISOString(),
    conversationId: message.conversationId,
    messageId: message.id,
    authorId: message.authorId,
    recipientIds,
    preview: toPreview(message.body),
    mentionIds: message.mentionIds ?? [],
    mutedIds,
    isGroup,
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

// a group is gone for everyone (see leaveGroup)
export function conversationDeletedEvent(
  conversationId: string,
): ConversationDeletedKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'conversation.deleted',
    occurredAt: new Date().toISOString(),
    conversationId,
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

// actorId reacted to `message` with emoji (or changed their emoji).
// Only the message fields the event needs, so a small select is enough.
export function reactionSetEvent(
  message: Pick<Message, 'id' | 'conversationId' | 'authorId' | 'body'>,
  actorId: string,
  emoji: string,
  isGroup: boolean,
): ReactionSetKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'message.reaction_set',
    occurredAt: new Date().toISOString(),
    conversationId: message.conversationId,
    messageId: message.id,
    actorId,
    authorId: message.authorId,
    emoji,
    preview: toPreview(message.body),
    isGroup,
  };
}

// actorId took their reaction to messageId back
export function reactionRemovedEvent(
  conversationId: string,
  messageId: string,
  actorId: string,
): ReactionRemovedKafkaEvent {
  return {
    eventId: randomUUID(),
    type: 'message.reaction_removed',
    occurredAt: new Date().toISOString(),
    conversationId,
    messageId,
    actorId,
  };
}

// The first EVENT_PREVIEW_MAX characters. If the cut lands in the middle of
// an emoji (2 UTF-16 units), drop its first half: Postgres jsonb rejects it.
function toPreview(body: string): string {
  const cut = body.slice(0, EVENT_PREVIEW_MAX);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}
