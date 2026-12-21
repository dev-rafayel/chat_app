import { z } from 'zod';
import {
  DELETE_SCOPES,
  editMessageSchema,
  sendMessageSchema,
  ulidSchema,
} from '@chat/shared';
import {
  HISTORY_PAGE_DEFAULT,
  HISTORY_PAGE_MAX,
  SEARCH_QUERY_MAX,
} from './messages.constants.js';
import { SINGLE_EMOJI } from './messages.constants.js';

// GET /conversations/:conversationId/messages/search?q=hello
export const searchRequestSchema = z.object({
  params: z.object({ conversationId: z.uuid() }),
  query: z.object({
    q: z.string().trim().min(1).max(SEARCH_QUERY_MAX),
  }),
});

// POST /messages: validate() checks { body, query, params } against this
export const sendMessageRequestSchema = z.object({
  body: sendMessageSchema,
});

// PATCH /messages/:messageId { body }
export const editMessageRequestSchema = z.object({
  params: z.object({
    messageId: ulidSchema,
  }),
  body: editMessageSchema,
});

const emojiSchema = z
  .string({ error: 'Emoji is required' })
  .max(32) // the db check allows up to 32
  .refine((value) => SINGLE_EMOJI.test(value), {
    error: 'Must be a single emoji',
  });

// PUT /messages/:messageId/reaction { emoji }: set yours, or replace it
export const setReactionRequestSchema = z.object({
  params: z.object({
    messageId: ulidSchema,
  }),
  body: z.object({
    emoji: emojiSchema,
  }),
});

// DELETE /messages/:messageId/reaction: remove yours
export const removeReactionRequestSchema = z.object({
  params: z.object({
    messageId: ulidSchema,
  }),
});

export const deleteMessageRequestSchema = z.object({
  params: z.object({
    messageId: ulidSchema,
  }),
  // missing: everyone (what DELETE always did)
  query: z.object({
    for: z.enum(DELETE_SCOPES).default('everyone'),
  }),
});

// GET /conversations/:conversationId/messages?before=&limit=
export const historyRequestSchema = z.object({
  params: z.object({
    conversationId: z.uuid(),
  }),
  query: z.object({
    before: z.ulid().optional(), // a message id: give me older ones
    limit: z.coerce // "50" -> 50
      .number()
      .int()
      .min(1)
      .max(HISTORY_PAGE_MAX)
      .default(HISTORY_PAGE_DEFAULT),
  }),
});
