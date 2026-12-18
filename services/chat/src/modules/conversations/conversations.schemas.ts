import {
  addMembersSchema,
  createGroupSchema,
  renameGroupSchema,
  ulidSchema,
  uuidSchema,
} from '@chat/shared';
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

export const addMembersRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: addMembersSchema,
});

export const removeMemberSchema = z.object({
  params: z.object({ conversationId: uuidSchema, userId: uuidSchema }),
});

export const renameGroupRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: renameGroupSchema,
});
