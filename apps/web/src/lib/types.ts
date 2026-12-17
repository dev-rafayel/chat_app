import type { Conversation, LastMessage, MessageReaction } from '@chat/shared';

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
};

export type UiMessage = {
  id?: string; // the server id
  clientMsgId: string;
  body: string;
  authorId: string;
  createdAt: string;
  editedAt: string | null;
  // failed: retrying may work (e.g. network). rejected: the server refused
  // it for good (403, e.g. blocked), so no Retry
  status: 'sending' | 'sent' | 'failed' | 'rejected';
  reactions: MessageReaction[];
};

// the chat open on the right: who it's with, and its conversation
// (null until the first message is sent, because empty chats aren't saved)
export type ActiveChat = {
  conversation: Conversation | null;
  user: SearchUser;
};

export type ConversationItem = {
  conversation: Conversation;
  user: SearchUser | null; // null = the user was deleted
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
