// a ticket (POST /ws-ticket) must be used to open the socket within this long
export const TICKET_TTL_MS = 30_000;

// a deleted account asking for a ticket (its access token still works for
// a few minutes)
export const ACCOUNT_DELETED = 'This account was deleted';
