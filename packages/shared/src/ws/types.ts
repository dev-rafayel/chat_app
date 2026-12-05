import type { ServerEvent } from './events.js';

// Response of POST /ws-ticket. Connect with ws://<gateway>?ticket=<ticket>.
export type WsTicketResponse = {
  ticket: string;
};

// Message published on DELIVER_CHANNEL.
export type DeliverMessage = {
  to: string;
  event: ServerEvent;
};
