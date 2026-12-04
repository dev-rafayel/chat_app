import type { IncomingMessage } from 'node:http';
import type { AccessTokenPayload } from '@chat/shared';
import { consumeTicket } from './ws.tickets.js';

export function authenticate(req: IncomingMessage): AccessTokenPayload | null {
  const query = req.url?.split('?')[1] ?? '';
  const ticket = new URLSearchParams(query).get('ticket');
  if (!ticket) {
    return null;
  }

  return consumeTicket(ticket);
}