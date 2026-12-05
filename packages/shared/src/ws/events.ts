import { z } from 'zod';
import { MESSAGE_BODY_MAX } from './constants.js';

export const sendMessageEventSchema = z.object({
  type: z.literal('message.send'),
  to: z.string().min(1),
  body: z.string().min(1).max(MESSAGE_BODY_MAX),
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

export type ServerErrorCode = 'INVALID_JSON' | 'INVALID_EVENT';

export type ServerErrorEvent = {
  type: 'error';
  code: ServerErrorCode;
  message: string;
};

export type ServerEvent = NewMessageEvent | ServerErrorEvent;
