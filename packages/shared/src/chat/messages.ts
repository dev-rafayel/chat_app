import { z } from 'zod';
import { ulidSchema, uuidSchema } from '../ids.js';
import { MESSAGE_BODY_MAX } from '../ws/constants.js';
import { GROUP_MEMBERS_MAX } from './constants.js';

// User-typed text: trimmed, not empty, at most `max` characters
export function textSchema(max: number) {
  return (
    z
      .string()
      .trim()
      .min(1)
      .max(max)
      // Postgres text can't store NUL: reject it here (400), not at insert (500)
      .refine(
        (s) => !s.includes('\u0000'),
        'text must not contain the NUL character',
      )
  );
}

// The text of a message: the same rules when sending and when editing
const messageBodySchema = textSchema(MESSAGE_BODY_MAX);

// Who the text @mentions (groups only). The server keeps only ids of
// people in the group, and never the author: anything else is dropped,
// not an error (someone may have left while you typed)
const mentionIdsSchema = z.array(uuidSchema).max(GROUP_MEMBERS_MAX).optional();

// Request body of POST /messages. Exactly one of:
// - toUserId: a direct message to a person. The conversation is created
//   together with the first message, so opening a chat never leaves an
//   empty one.
// - conversationId: a message to a chat that exists (groups always use this).
// Strict objects: a body with both ids is rejected (400), not half-read.
// replyToId (either kind): must be a text message in the same chat.
export const sendMessageSchema = z.union([
  z.strictObject({
    toUserId: uuidSchema,
    clientMsgId: uuidSchema,
    body: messageBodySchema,
    replyToId: ulidSchema.optional(), // a reply: the message it answers
    mentionIds: mentionIdsSchema,
  }),
  z.strictObject({
    conversationId: uuidSchema,
    clientMsgId: uuidSchema,
    body: messageBodySchema,
    replyToId: ulidSchema.optional(), // a reply: the message it answers
    mentionIds: mentionIdsSchema,
  }),
]);

// Request body of PATCH /messages/:messageId (only the author can edit)
// mentionIds: who the NEW text mentions (missing = unchanged). An edit
// notifies nobody, even someone newly mentioned
export const editMessageSchema = z.object({
  body: messageBodySchema,
  mentionIds: mentionIdsSchema,
});

// DELETE /messages/:messageId?for=me|everyone. me: hidden only for you
// (any message you can see); everyone: removed for all (your own only)
export const DELETE_SCOPES = ['me', 'everyone'] as const;
