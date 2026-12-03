import { z } from 'zod';

export const sendMessageEventSchema = z.object({
  type: z.literal('message.send'),
  to: z.string().min(1),
  body: z.string().min(1).max(1000),
});

export type SendMessageEvent = z.infer<typeof sendMessageEventSchema>;

export const clientEventSchema = z.discriminatedUnion('type', [
  sendMessageEventSchema,
]);

export type ClientEvent = z.infer<typeof clientEventSchema>;

export type NewMessageEvent = {
  type: 'message.new';
  from: string;
  body: string;
};

export type ServerErrorEvent = {
  type: 'error';
  code: 'INVALID_JSON' | 'INVALID_EVENT';
  message: string;
};

export type ServerEvent = NewMessageEvent | ServerErrorEvent;
