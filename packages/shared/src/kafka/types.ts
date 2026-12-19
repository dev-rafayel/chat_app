import type { z } from 'zod';
import type {
  chatMessagesKafkaEventSchema,
  messageCreatedKafkaEventSchema,
  messageDeletedKafkaEventSchema,
  conversationReadKafkaEventSchema,
  reactionSetKafkaEventSchema,
  reactionRemovedKafkaEventSchema,
  conversationDeletedKafkaEventSchema,
} from './schemas.js';

export type MessageCreatedKafkaEvent = z.infer<
  typeof messageCreatedKafkaEventSchema
>;
export type MessageDeletedKafkaEvent = z.infer<
  typeof messageDeletedKafkaEventSchema
>;
export type ConversationReadKafkaEvent = z.infer<
  typeof conversationReadKafkaEventSchema
>;
export type ReactionSetKafkaEvent = z.infer<typeof reactionSetKafkaEventSchema>;
export type ReactionRemovedKafkaEvent = z.infer<
  typeof reactionRemovedKafkaEventSchema
>;
export type ConversationDeletedKafkaEvent = z.infer<
  typeof conversationDeletedKafkaEventSchema
>;
// any event from the chat.messages topic
export type ChatMessagesKafkaEvent = z.infer<
  typeof chatMessagesKafkaEventSchema
>;

export type KafkaLogEntry = {
  namespace: string; // which part of kafkajs, e.g. "Connection", "Consumer"
  level: number;
  log: { message: string; timestamp?: string; [key: string]: unknown };
};
