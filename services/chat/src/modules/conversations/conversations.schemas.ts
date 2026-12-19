import {
  addMembersSchema,
  createGroupSchema,
  renameGroupSchema,
  makeAdminSchema,
  muteSchema,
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

export const makeAdminRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: makeAdminSchema,
});

export const dismissAdminSchema = z.object({
  params: z.object({ conversationId: uuidSchema, userId: uuidSchema }),
});

// PUT / DELETE /conversations/:conversationId/photo (the image is the raw
// body, read by groupPhotoStore.readBody, not checked here)
export const groupPhotoSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
});

export const muteRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: muteSchema,
});
