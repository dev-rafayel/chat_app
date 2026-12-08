import type { ChatMessage } from '../chat/messages.js';

// Events the server sends to clients. Messages are still sent with
// POST /messages; the chat service saves them and publishes message.new.

export type NewMessageEvent = {
  type: 'message.new';
  message: ChatMessage;
};

// "fromUserId is typing to you" (not saved anywhere)
export type TypingEvent = {
  type: 'typing';
  fromUserId: string;
};

// "userId is online / offline" (to sockets that watch userId)
export type PresenceEvent = {
  type: 'presence';
  userId: string;
  online: boolean;
};

export type ServerErrorCode = 'INVALID_EVENT';

export type ServerErrorEvent = {
  type: 'error';
  code: ServerErrorCode;
  message: string;
};

export type ServerEvent =
  NewMessageEvent | TypingEvent | PresenceEvent | ServerErrorEvent;
