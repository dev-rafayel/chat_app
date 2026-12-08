import { z } from 'zod';
import { uuidSchema } from '../ids.js';
import { MESSAGE_BODY_MAX } from '../ws/constants.js';

// The text of a message: the same rules when sending and when editing
const messageBodySchema = z
  .string()
  .trim()
  .min(1)
  .max(MESSAGE_BODY_MAX)
  // Postgres text can't store NUL: reject it here (400), not at insert (500)
  .refine(
    (s) => !s.includes('\u0000'),
    'body must not contain the NUL character',
  );

// Request body of POST /messages.
// Sent to a user, not a conversation: the conversation is created
// together with the first message, so opening a chat never leaves an empty one.
export const sendMessageSchema = z.object({
  toUserId: uuidSchema,
  clientMsgId: uuidSchema,
  body: messageBodySchema,
});

// Request body of PATCH /messages/:messageId (only the author can edit)
export const editMessageSchema = z.object({
  body: messageBodySchema,
});
