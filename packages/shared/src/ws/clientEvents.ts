import { z } from 'zod';

// What a client may send over the socket. The gateway checks every
// incoming event against clientEventSchema before using it.

// "I'm typing to this user" (sent again every few seconds while typing)
export const typingClientEventSchema = z.object({
  type: z.literal('typing'),
  toUserId: z.uuid(),
});

// picks the right schema by `type`; new client events are added here
export const clientEventSchema = z.discriminatedUnion('type', [
  typingClientEventSchema,
]);

export type TypingClientEvent = z.infer<typeof typingClientEventSchema>;
export type ClientEvent = z.infer<typeof clientEventSchema>;
