import type { IncomingMessage } from 'node:http';
import type { AccessTokenPayload } from '@chat/shared';
import { consumeTicket } from '../tickets/tickets.service.js';

export async function authenticate(
  req: IncomingMessage,
): Promise<AccessTokenPayload | null> {
  const query = req.url?.split('?')[1] ?? '';
  const ticket = new URLSearchParams(query).get('ticket');
  if (!ticket) {
    return null;
  }

  return consumeTicket(ticket);
}
