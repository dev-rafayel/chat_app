import { z } from 'zod';
import { EVENT_PREVIEW_MAX } from './constants.js';

// A new message was saved. Written by chat, read by notification.
export const messageCreatedKafkaEventSchema = z.object({
  eventId: z.uuid(), // unique per event: tells duplicates apart in logs
  type: z.literal('message.created'),
  occurredAt: z.iso.datetime(), // when the message was saved
  conversationId: z.uuid(),
  messageId: z.ulid(),
  authorId: z.uuid(),
  recipientId: z.uuid(), // the other person in the chat
  preview: z.string().max(EVENT_PREVIEW_MAX), // start of the body
});

// A message was deleted. Notification removes its notification.
export const messageDeletedKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('message.deleted'),
  occurredAt: z.iso.datetime(), // when it was deleted
  conversationId: z.uuid(),
  messageId: z.ulid(),
});

// Every event in the chat.messages topic; `type` says which one.
export const chatMessagesKafkaEventSchema = z.discriminatedUnion('type', [
  messageCreatedKafkaEventSchema,
  messageDeletedKafkaEventSchema,
]);
