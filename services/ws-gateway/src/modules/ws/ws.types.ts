import type { AccessTokenPayload } from '@chat/shared';

export type TicketEntry = {
  user: AccessTokenPayload;
  expiresAt: number;
};
