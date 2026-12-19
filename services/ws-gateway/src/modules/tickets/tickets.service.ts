import crypto from 'node:crypto';
import type { AccessTokenPayload } from '@chat/shared';
import { redis } from '../../utils/redis.js';
import { TICKET_TTL_MS } from './tickets.constants.js';

function ticketKey(ticket: string): string {
  return `ticket:${ticket}`;
}

export async function createTicket(user: AccessTokenPayload): Promise<string> {
  const ticket = crypto.randomBytes(32).toString('base64url');
  await redis.set(ticketKey(ticket), JSON.stringify(user), 'PX', TICKET_TTL_MS);
  return ticket;
}

export async function consumeTicket(
  ticket: string,
): Promise<AccessTokenPayload | null> {
  const value = await redis.getdel(ticketKey(ticket));
  if (!value) {
    return null;
  }
  return JSON.parse(value) as AccessTokenPayload;
}
