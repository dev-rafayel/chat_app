import type { ConversationRow } from './conversations.types.js';
import type { Conversation } from '@chat/shared';
import { hideIfDeleted } from '../../utils/deletedUsers.js';

// A conversations row -> the Conversation the API sends

export function toConversationView(
  row: ConversationRow,
  myId: string,
): Conversation {
  const base = {
    id: row.id,
    lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    // null in /with/:userId and POST: they don't load it.
    // id: lets the client tell whether an edited message is this one
    // (a member_added line's body is '', so the body isn't checked)
    // a deleted author's text: '' + unavailable
    lastMessage:
      row.lastId && row.lastAuthorId
        ? hideIfDeleted(
            {
              id: row.lastId,
              body: row.lastBody ?? '',
              authorId: row.lastAuthorId,
              kind: row.lastKind ?? 'text',
              ...(row.lastUserIds ? { userIds: row.lastUserIds } : {}),
            },
            row.lastKind ?? 'text',
          )
        : null,
    // 0-10; 10 means "9+". 0 in /with/:userId and POST: they don't count it
    unreadCount: row.unreadCount ?? 0,
    muted: row.muted ?? false,
    pinnedAt: row.pinnedAt?.toISOString() ?? null,
  };

  if (row.type === 'group') {
    // removed by the admin: read-only, and who's in it now is none of
    // their business anymore
    const removed = !!row.removedLineId;
    // title: the conversations_shape check makes it non-null for groups
    return {
      ...base,
      type: 'group',
      title: row.title!,
      avatarUrl: row.avatarUrl ?? null,
      memberIds: removed ? [] : (row.memberIds ?? []),
      // never empty for a member (createGroup sets one, leaveGroup makes
      // sure one stays)
      adminIds: removed ? [] : (row.adminIds ?? []),
      removed,
      onlyAdminsSend: row.onlyAdminsSend,
      onlyAdminsAdd: row.onlyAdminsAdd,
    };
  }

  // direct: conversations_shape makes both users non-null
  return {
    ...base,
    type: 'direct',
    otherUserId: row.userAId === myId ? row.userBId! : row.userAId!,
  };
}
