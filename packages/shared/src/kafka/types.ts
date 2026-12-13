import type { z } from 'zod';
import type {
  chatMessagesKafkaEventSchema,
  messageCreatedKafkaEventSchema,
  messageDeletedKafkaEventSchema,
  conversationReadKafkaEventSchema,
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
// any event from the chat.messages topic
export type ChatMessagesKafkaEvent = z.infer<
  typeof chatMessagesKafkaEventSchema
>;
