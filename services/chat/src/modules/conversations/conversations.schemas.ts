import { ulidSchema, uuidSchema, createGroupSchema } from '@chat/shared';
import { z } from 'zod';

export const createConversationSchema = z.object({
  body: z.object({
    userId: uuidSchema,
  }),
});

export const createGroupRequestSchema = z.object({
  body: createGroupSchema,
});

export type CreateConversationInput = z.infer<
  typeof createConversationSchema
>['body'];

export const conversationWithUserSchema = z.object({
  params: z.object({
    userId: uuidSchema,
  }),
});

export const markReadSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: z.object({ messageId: ulidSchema }),
});

export const leaveGroupSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
});
