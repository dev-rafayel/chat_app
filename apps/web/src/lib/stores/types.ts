// Types of lib/stores (ActiveChat is also used by what shows the open chat)
import type { Conversation } from '@chat/shared';
import type { GroupConversation, SearchUser } from '@/lib/types';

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

export type Editing = { id: string; body: string } | null;

// the server calls behind one list of user ids (favorites, blocks)
export type UserIdSetApi = {
  name: string; // for the logs
  load: (token: string) => Promise<{ userIds: string[] }>;
  add: (token: string, userId: string) => Promise<void>;
  remove: (token: string, userId: string) => Promise<void>;
};
