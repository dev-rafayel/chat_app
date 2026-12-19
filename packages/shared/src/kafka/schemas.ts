import { z } from 'zod';
import { GROUP_MEMBERS_MAX } from '../chat/constants.js';
import { EVENT_PREVIEW_MAX } from './constants.js';

// A new message was saved. Written by chat, read by notification.
export const messageCreatedKafkaEventSchema = z.object({
  eventId: z.uuid(), // unique per event: tells duplicates apart in logs
  type: z.literal('message.created'),
  occurredAt: z.iso.datetime(), // when the message was saved
  conversationId: z.uuid(),
  messageId: z.ulid(),
  authorId: z.uuid(),
  // everyone in the chat except the author: each gets a notification
  recipientIds: z
    .array(z.uuid())
    .min(1)
    .max(GROUP_MEMBERS_MAX - 1),
  preview: z.string().max(EVENT_PREVIEW_MAX), // start of the body
  // recipients the message @mentions: their notification is a "mention".
  // default: events written before mentions existed have none
  mentionIds: z
    .array(z.uuid())
    .max(GROUP_MEMBERS_MAX - 1)
    .default([]),
  // recipients who muted the chat: no notification for them, unless the
  // message @mentions them. default: events from before mute have none
  mutedIds: z
    .array(z.uuid())
    .max(GROUP_MEMBERS_MAX - 1)
    .default([]),
  // a group (true) or a direct chat: which notification settings apply.
  // default: events from before this field were all treated as direct
  isGroup: z.boolean().default(false),
});

// A message was deleted. Notification removes its notification.
export const messageDeletedKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('message.deleted'),
  occurredAt: z.iso.datetime(), // when it was deleted
  conversationId: z.uuid(),
  messageId: z.ulid(),
});

// Someone read a chat up to a message. Notification marks that chat's
// notifications for them as read (up to that message).
export const conversationReadKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('conversation.read'),
  occurredAt: z.iso.datetime(), // when it was read
  conversationId: z.uuid(),
  userId: z.uuid(), // who read it
  messageId: z.ulid(), // the newest message they saw
});

// Someone reacted to a message, or changed their emoji. Written by chat
// (not when you react to your own message), read by notification: the
// author gets a notification, replacing the one for the old emoji.
export const reactionSetKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('message.reaction_set'),
  occurredAt: z.iso.datetime(), // when the reaction was saved
  conversationId: z.uuid(),
  messageId: z.ulid(), // the message reacted to
  actorId: z.uuid(), // who reacted
  authorId: z.uuid(), // who wrote the message: gets the notification
  emoji: z.string().min(1).max(32),
  preview: z.string().max(EVENT_PREVIEW_MAX), // start of the message's body
  isGroup: z.boolean().default(false), // as in message.created
});

// Someone took their reaction back. Notification removes the notification
// that reaction made.
export const reactionRemovedKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('message.reaction_removed'),
  occurredAt: z.iso.datetime(), // when it was removed
  conversationId: z.uuid(),
  messageId: z.ulid(),
  actorId: z.uuid(), // who removed their reaction
});

// Every event in the chat.messages topic; `type` says which one.
// A group was deleted (nobody has it in their list anymore): everything
// about it goes, e.g. its notifications
export const conversationDeletedKafkaEventSchema = z.object({
  eventId: z.uuid(),
  type: z.literal('conversation.deleted'),
  occurredAt: z.iso.datetime(),
  conversationId: z.uuid(),
});

export const chatMessagesKafkaEventSchema = z.discriminatedUnion('type', [
  messageCreatedKafkaEventSchema,
  messageDeletedKafkaEventSchema,
  conversationReadKafkaEventSchema,
  reactionSetKafkaEventSchema,
  reactionRemovedKafkaEventSchema,
  conversationDeletedKafkaEventSchema,
]);
