import type { AppNotification } from '@chat/shared';
import type { Notification } from '../../db/schema.js';

// db row -> what clients get (dates as ISO strings, no user_id)
export function toAppNotification(row: Notification): AppNotification {
  return {
    id: row.id,
    type: row.type as AppNotification['type'], // the db check allows only these
    actorId: row.actorId,
    conversationId: row.conversationId,
    messageId: row.messageId,
    preview: row.preview,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt?.toISOString() ?? null,
  };
}
