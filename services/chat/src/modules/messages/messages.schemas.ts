import { z } from 'zod';
import { editMessageSchema, sendMessageSchema, ulidSchema } from '@chat/shared';
import {
  HISTORY_PAGE_DEFAULT,
  HISTORY_PAGE_MAX,
} from './messages.constants.js';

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

export const deleteMessageRequestSchema = z.object({
  params: z.object({
    messageId: ulidSchema,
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
