import {
  muteSchema,
  pinChatSchema,
  ulidSchema,
  uuidSchema,
} from '@chat/shared';
import { z } from 'zod';

export const createConversationSchema = z.object({
  body: z.object({
    userId: uuidSchema,
  }),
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

export const muteRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: muteSchema,
});

export const pinChatRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: pinChatSchema,
});

export const deleteChatSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
});
