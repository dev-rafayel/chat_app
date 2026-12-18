import type { z } from 'zod';
import type {
  addMembersSchema,
  createGroupSchema,
  renameGroupSchema,
} from './conversations.js';
import type { editMessageSchema, sendMessageSchema } from './messages.js';

// - text: what someone wrote
// The rest are lines in a group about what authorId did. The client writes
// the sentence from the names. They can't be edited, deleted or reacted to,
// and notify nobody:
// - member_added: "authorId added userIds" (body '')
// - member_removed: "authorId removed userIds" (body '')
// - member_left: "authorId left" (body '')
// - title_changed: "authorId renamed the group to body"
export type MessageKind =
  'text' | 'member_added' | 'member_removed' | 'member_left' | 'title_changed';

// A saved message: what the chat service returns over HTTP
// and what the gateway delivers over the WebSocket.
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorId: string;
  kind: MessageKind;
  userIds?: string[]; // member_added / member_removed: who. Missing otherwise
  body: string;
  clientMsgId: string;
  createdAt: string; // ISO date, e.g. "2026-12-05T12:00:00.000Z"
  editedAt: string | null; // ISO date of the last edit; null = never edited
  // Only in history pages. Missing = "not included here", NOT "none":
  // message.new / message.updated leave it out, and the client keeps what
  // it has. Reactions change only through message.reactions events.
  reactions?: MessageReaction[];
};

export type MessageReaction = {
  emoji: string;
  userId: string;
};

export type ReactionsResponse = {
  reactions: MessageReaction[];
};

// Request bodies (shapes from the schemas in messages.ts)
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type EditMessageInput = z.infer<typeof editMessageSchema>;
export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type AddMembersInput = z.infer<typeof addMembersSchema>;
export type RenameGroupInput = z.infer<typeof renameGroupSchema>;

// Response of GET /conversations/:conversationId/messages
export type MessagesPage = {
  messages: ChatMessage[]; // oldest → newest
  nextCursor: string | null; // ?before= for older ones; null = no more
};

// The newest message of a chat, shown under its name in the chat list
export type LastMessage = {
  id: string; // to tell whether an edited message is the chat's last one
  body: string;
  authorId: string;
  kind: MessageKind;
  userIds?: string[]; // as in ChatMessage
};

export type ConversationType = 'direct' | 'group';

type ConversationBase = {
  id: string;
  lastMessageAt: string | null;
  createdAt: string;
  lastMessage: LastMessage | null; // null until the first message is saved
  unreadCount: number;
};

// A chat in GET /conversations. `type` says which kind:
// - direct: you and one other person
// - group: a title and its members (memberIds includes you)
export type Conversation =
  | (ConversationBase & { type: 'direct'; otherUserId: string })
  | (ConversationBase & {
      type: 'group';
      title: string;
      memberIds: string[];
      // the admin (the `owner` role): the only one who may add and remove
      // members. Starts as the creator; if they leave, the member who
      // joined earliest takes over. '' when you were removed
      ownerId: string;
      // the admin removed you: the group stays in your list, read-only. Its
      // history stops at the "removed you" line, memberIds is [], and you
      // can't send, react, edit or delete. Leaving deletes it from your list
      removed: boolean;
    });
