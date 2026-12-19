// Max length of a chat message body (characters).
export const MESSAGE_BODY_MAX = 1000;

// Redis pub/sub channel the gateways listen on to deliver events to users.
export const DELIVER_CHANNEL = 'ws:deliver';

// Close codes the gateway sends to clients.
export const WS_CLOSE_CODES = {
  GOING_AWAY: 1001, // gateway shutting down: reconnect
  MESSAGE_TOO_BIG: 1009, // frame over the size limit
  ACCOUNT_DELETED: 4003, // the user deleted their account: don't reconnect
} as const;

// Typing indicator.
// Client: while typing, send "typing" at most this often.
export const TYPING_SEND_EVERY_MS = 3_000;
// Receiver: hide "X is typing…" when no new "typing" came for this long.
export const TYPING_SHOW_MS = 5_000;

// Online status: max users one socket can watch with presence.subscribe.
export const PRESENCE_SUBSCRIBE_MAX = 100;

// Redis set with the user ids of a chat's members. Chat writes it (when a
// chat is made, and all of them at startup); the gateway reads it to send
// "typing" to the chat's other members (it has no database of its own).
export function conversationMembersKey(conversationId: string): string {
  return `conv:${conversationId}:members`;
}
