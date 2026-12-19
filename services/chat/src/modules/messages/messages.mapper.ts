import type { ChatMessage } from '@chat/shared';
import type { Message } from '../../db/schema.js';
import { hideIfDeleted } from '../../utils/deletedUsers.js';

// DB row -> the shape the API returns and the gateways deliver.
// A deleted author's text: '' + unavailable
export function toChatMessage(row: Message): ChatMessage {
  return hideIfDeleted(toApiShape(row), row.kind);
}

function toApiShape(row: Message): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    authorId: row.authorId,
    kind: row.kind,
    ...(row.userIds ? { userIds: row.userIds } : {}),
    ...(row.mentionIds ? { mentionIds: row.mentionIds } : {}),
    body: row.body,
    clientMsgId: row.clientMsgId,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
  };
}
