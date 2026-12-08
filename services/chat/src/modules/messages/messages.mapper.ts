import type { ChatMessage } from '@chat/shared';
import type { Message } from '../../db/schema.js';

// DB row -> the shape the API returns and the gateways deliver
export function toChatMessage(row: Message): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    authorId: row.authorId,
    body: row.body,
    clientMsgId: row.clientMsgId,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
  };
}
