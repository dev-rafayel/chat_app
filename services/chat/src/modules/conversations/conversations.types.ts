import type { MessageKind } from '@chat/shared';
import type { Conversation } from '../../db/schema.js';

// what toConversationView() needs from a conversations row
export type ConversationRow = Pick<
  Conversation,
  | 'id'
  | 'type'
  | 'title'
  | 'avatarUrl'
  | 'onlyAdminsSend'
  | 'onlyAdminsAdd'
  | 'userAId'
  | 'userBId'
  | 'lastMessageAt'
  | 'createdAt'
> & {
  // groups: everyone in it, you included (direct chats don't need it)
  memberIds?: string[] | null;
  // groups: the admins (members with the `owner` role)
  adminIds?: string[] | null;
  // groups: set when the admin removed you (see conversation_participants)
  removedLineId?: string | null;
  // only the list query fills these
  lastId?: string | null;
  lastBody?: string | null;
  lastAuthorId?: string | null;
  lastKind?: MessageKind | null;
  lastUserIds?: string[] | null;
  unreadCount?: number | null;
  muted?: boolean | null; // you muted it (only the list query loads it)
  pinnedAt?: Date | null; // you pinned it (only the list query loads it)
};
