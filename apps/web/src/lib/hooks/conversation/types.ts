// Types used only by lib/hooks/conversation
import type { SearchUser, GroupConversation } from '@/lib/types';
import type { Conversation, MessageSearchResult } from '@chat/shared';

export type DirectConversation = Extract<Conversation, { type: 'direct' }>;

// the chat open on the right:
// - direct: who it's with, and its conversation (null until the first
//   message is sent, because empty direct chats aren't saved)
// - group: always saved (it was made with POST /conversations/groups)
export type ActiveChat =
  | {
      type: 'direct';
      conversation: DirectConversation | null;
      user: SearchUser;
    }
  | { type: 'group'; conversation: GroupConversation };

// where a message goes: a person (the first message of a direct chat,
// which creates it), or a chat that exists (every group, and a direct chat
// after its first message)
export type SendTarget = { toUserId: string } | { conversationId: string };

export type Found = MessageSearchResult & {
  key: string; // which chat + text these are for
  index: number; // the match shown now: 0 = the newest
  error: string | null;
};
