import type { ChatMessage } from '../chat/messages.js';

// The socket is receive-only for now: clients send messages with
// POST /messages, the chat service saves them and
// publishes the events below to the gateways.

export type NewMessageEvent = {
  type: 'message.new';
  message: ChatMessage;
};

export type ServerErrorCode = 'INVALID_EVENT';

export type ServerErrorEvent = {
  type: 'error';
  code: ServerErrorCode;
  message: string;
};

export type ServerEvent = NewMessageEvent | ServerErrorEvent;
