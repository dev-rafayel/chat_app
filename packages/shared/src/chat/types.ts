import type { z } from 'zod';
import type { editMessageSchema, sendMessageSchema } from './messages.js';

// A saved message: what the chat service returns over HTTP
// and what the gateway delivers over the WebSocket.
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorId: string;
  body: string;
  clientMsgId: string;
  createdAt: string; // ISO date, e.g. "2026-12-05T12:00:00.000Z"
  editedAt: string | null; // ISO date of the last edit; null = never edited
};

// Request bodies (shapes from the schemas in messages.ts)
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type EditMessageInput = z.infer<typeof editMessageSchema>;

// Response of GET /conversations/:conversationId/messages
export type MessagesPage = {
  messages: ChatMessage[]; // oldest → newest
  nextCursor: string | null; // ?before= for older ones; null = no more
};
