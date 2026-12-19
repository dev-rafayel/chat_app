import type {
  Conversation,
  LastMessage,
  MessageKind,
  MessageReaction,
  ReplyPreview,
} from '@chat/shared';

// moved to shared (the chat service returns them); re-exported so the
// web's imports from '@/lib/types' keep working
export type { Conversation, LastMessage };

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string; // access token
};

export type User = {
  id: string;
  username: string;
  email?: string; // returned by register
  displayName: string | null; // null = not chosen yet (shows the username)
  avatarUrl: string | null;
};

// GET /auth/me: your own full profile (the Settings tab)
export type Profile = User & {
  email: string;
  phone: string | null;
  showOnline: boolean; // Privacy: others see when you're online
  createdAt: string; // ISO date
};

export type AuthResponse = {
  user: User;
  accessToken: string;
};

export type MessageResponse = {
  message: string;
};

export type ResetCodeResponse = MessageResponse & {
  resendAfterSeconds: number; // wait this long before asking for another code
};

export type SearchUser = {
  id: string;
  username: string;
  displayName: string | null; // null = not chosen yet (shows the username)
  avatarUrl: string | null;
  // /users/by-ids only: the account was deleted (username is '', the name
  // shows as "Deleted account")
  deleted?: boolean;
};

export type UiMessage = {
  id?: string; // the server id
  clientMsgId: string;
  // text, or a group's "X added Y" line (drawn centered, not as a bubble)
  kind: MessageKind;
  userIds?: string[]; // member_added / member_removed / admin_*: who
  body: string;
  authorId: string;
  createdAt: string;
  editedAt: string | null;
  // failed: retrying may work (e.g. network). rejected: the server refused
  // it for good (403, e.g. blocked), so no Retry
  status: 'sending' | 'sent' | 'failed' | 'rejected';
  reactions: MessageReaction[];
  replyTo?: ReplyPreview; // a reply: the quote of the message it answers
  mentionIds?: string[]; // groups: who it @mentions
  // the author deleted their account: body is "Message unavailable"
  unavailable?: true;
};

export type DirectConversation = Extract<Conversation, { type: 'direct' }>;
export type GroupConversation = Extract<Conversation, { type: 'group' }>;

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

export type ConversationItem = {
  conversation: Conversation;
  // direct: the other person (null = they were deleted). Groups: always
  // null; their members' names come from useConversations' `people`
  user: SearchUser | null;
};

export type PopupOptions = {
  title: string;
  body: string;
  tag: string;
  onClick: () => void;
};

export type ReactionChip = {
  emoji: string;
  count: number; // how many people reacted with it
  mine: boolean;
};
