import type { AppNotification } from '@chat/shared';
import type { Notification } from '../../db/schema.js';

// db row -> what clients get (dates as ISO strings, no user_id)
export function toAppNotification(row: Notification): AppNotification {
  const base = {
    id: row.id,
    actorId: row.actorId,
    conversationId: row.conversationId,
    messageId: row.messageId,
    preview: row.preview,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt?.toISOString() ?? null,
  };

  if (row.type === 'reaction') {
    // the notifications_emoji_matches_type check makes null impossible here
    return { ...base, type: 'reaction', emoji: row.emoji ?? '' };
  }
  return { ...base, type: row.type, emoji: null }; // dm_received / mention
}
