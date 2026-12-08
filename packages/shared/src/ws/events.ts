import type { ChatMessage } from '../chat/types.js';

// Events the server sends to clients. Messages are still sent with
// POST /messages; the chat service saves them and publishes message.new.

export type NewMessageEvent = {
  type: 'message.new';
  message: ChatMessage;
};

// a message was edited: replace the one with the same id on the screen
export type MessageUpdatedEvent = {
  type: 'message.updated';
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
  | NewMessageEvent
  | MessageUpdatedEvent
  | TypingEvent
  | PresenceEvent
  | ServerErrorEvent;
