import type { Conversation } from '../../db/schema.js';

// what toConversationView() needs from a conversations row
export type ConversationRow = Pick<
  Conversation,
  'id' | 'userAId' | 'userBId' | 'lastMessageAt' | 'createdAt'
> & {
  // only the list query fills these
  lastBody?: string | null;
  lastAuthorId?: string | null;
};
