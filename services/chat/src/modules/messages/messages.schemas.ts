import { z } from 'zod';
import { sendMessageSchema } from '@chat/shared';

// POST /messages: validate() checks { body, query, params } against this
export const sendMessageRequestSchema = z.object({
  body: sendMessageSchema,
});

export type SendMessageRequest = z.infer<
  typeof sendMessageRequestSchema
>['body'];
