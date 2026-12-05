// Max length of a chat message body (characters).
export const MESSAGE_BODY_MAX = 1000;

// Redis pub/sub channel the gateways listen on to deliver events to users.
export const DELIVER_CHANNEL = 'ws:deliver';

// Close codes the gateway sends to clients.
export const WS_CLOSE_CODES = {
  GOING_AWAY: 1001, // gateway shutting down: reconnect
  MESSAGE_TOO_BIG: 1009, // frame over the size limit
} as const;
