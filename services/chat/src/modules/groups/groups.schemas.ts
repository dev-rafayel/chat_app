import { z } from 'zod';
import {
  createGroupSchema,
  uuidSchema,
  addMembersSchema,
  renameGroupSchema,
  makeAdminSchema,
  groupSettingsSchema,
} from '@chat/shared';

export const createGroupRequestSchema = z.object({
  body: createGroupSchema,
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
export const groupSettingsRequestSchema = z.object({
  params: z.object({ conversationId: uuidSchema }),
  body: groupSettingsSchema,
});
