import type { ChatMessage } from '@chat/shared';
import type { UiMessage } from './types';

// A message the server has saved (from POST /messages, the socket, or history)
// becomes a 'sent' bubble.
export function toUiMessage(m: ChatMessage): UiMessage {
  return {
    id: m.id,
    clientMsgId: m.clientMsgId,
    body: m.body,
    authorId: m.authorId,
    createdAt: m.createdAt,
    editedAt: m.editedAt,
    status: 'sent',
  };
}
