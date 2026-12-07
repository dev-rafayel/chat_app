import { z } from 'zod';
import { uuidSchema } from '../ids.js';
import { MESSAGE_BODY_MAX } from '../ws/constants.js';

// A saved message: what the chat service returns over HTTP
// and what the gateway delivers over the WebSocket.
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorId: string;
  body: string;
  clientMsgId: string;
  createdAt: string; // ISO date, e.g. "2026-12-05T12:00:00.000Z"
};

// Request body of POST /messages.
// Sent to a user, not a conversation: the conversation is created
// together with the first message, so opening a chat never leaves an empty one.
export const sendMessageSchema = z.object({
  toUserId: uuidSchema,
  clientMsgId: uuidSchema,
  body: z
    .string()
    .trim()
    .min(1)
    .max(MESSAGE_BODY_MAX)
    // Postgres text can't store NUL: reject it here (400), not at insert (500)
    .refine(
      (s) => !s.includes('\u0000'),
      'body must not contain the NUL character',
    ),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

// Response of GET /conversations/:conversationId/messages
export type MessagesPage = {
  messages: ChatMessage[]; // oldest → newest
  nextCursor: string | null; // ?before= for older ones; null = no more
};
