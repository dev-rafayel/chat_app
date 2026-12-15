import { z } from 'zod';
import { uuidSchema } from '../ids.js';
import { PRESENCE_SUBSCRIBE_MAX } from './constants.js';

// What a client may send over the socket. The gateway checks every
// incoming event against clientEventSchema before using it.

// "I'm typing in this chat" (sent again every few seconds while typing).
// The gateway sends it to the chat's other members.
export const typingClientEventSchema = z.object({
  type: z.literal('typing'),
  conversationId: uuidSchema,
});

// "Tell me when these users go online/offline" (replaces the previous list;
// [] = watch nobody). The gateway answers with their current status first.
export const presenceSubscribeClientEventSchema = z.object({
  type: z.literal('presence.subscribe'),
  userIds: z.array(uuidSchema).max(PRESENCE_SUBSCRIBE_MAX),
});

// picks the right schema by `type`; new client events are added here
export const clientEventSchema = z.discriminatedUnion('type', [
  typingClientEventSchema,
  presenceSubscribeClientEventSchema,
]);
