import { z } from 'zod';

export const createConversationSchema = z.object({
  body: z.object({
    userId: z.string().toLowerCase().pipe(z.uuid()),
  }),
});

export type CreateConversationInput = z.infer<
  typeof createConversationSchema
>['body'];

export const conversationWithUserSchema = z.object({
  params: z.object({
    userId: z.string().toLowerCase().pipe(z.uuid()),
  }),
});
