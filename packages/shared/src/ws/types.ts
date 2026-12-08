import type { z } from 'zod';
import type {
  clientEventSchema,
  presenceSubscribeClientEventSchema,
  typingClientEventSchema,
} from './clientEvents.js';
import type { ServerEvent } from './events.js';

// Events a client sends (shapes from the schemas in clientEvents.ts)
export type TypingClientEvent = z.infer<typeof typingClientEventSchema>;
export type PresenceSubscribeClientEvent = z.infer<
  typeof presenceSubscribeClientEventSchema
>;
export type ClientEvent = z.infer<typeof clientEventSchema>;

// Response of POST /ws-ticket. Connect with ws://<gateway>?ticket=<ticket>.
export type WsTicketResponse = {
  ticket: string;
};

// Message published on DELIVER_CHANNEL.
export type DeliverMessage = {
  to: string;
  event: ServerEvent;
};
