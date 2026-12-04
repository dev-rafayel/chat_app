import crypto from 'node:crypto';
import type { WebSocketServer } from 'ws';
import type { AccessTokenPayload } from '@chat/shared';
import { TICKET_CLEANUP_INTERVAL_MS, TICKET_TTL_MS } from './constants.js';
import type { TicketEntry } from './ws.types.js';

const tickets = new Map<string, TicketEntry>();

export function createTicket(user: AccessTokenPayload): string {
  const ticket = crypto.randomBytes(32).toString('base64url');
  tickets.set(ticket, { user, expiresAt: Date.now() + TICKET_TTL_MS });
  return ticket;
}

export function consumeTicket(ticket: string): AccessTokenPayload | null {
  const entry = tickets.get(ticket);
  if (!entry) {
    return null;
  }

  tickets.delete(ticket);

  if (entry.expiresAt < Date.now()) {
    return null;
  }
  return entry.user;
}

export function removeExpiredTickets(): void {
  for (const [ticket, entry] of tickets) {
    if (entry.expiresAt < Date.now()) {
      tickets.delete(ticket);
    }
  }
}

export function startTicketCleanup(wss: WebSocketServer): void {
  const interval = setInterval(
    removeExpiredTickets,
    TICKET_CLEANUP_INTERVAL_MS,
  );

  wss.on('close', () => clearInterval(interval));
}

