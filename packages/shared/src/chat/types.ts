import type { z } from 'zod';
import type { addMembersSchema, createGroupSchema } from './conversations.js';
import type { editMessageSchema, sendMessageSchema } from './messages.js';

// - text: what someone wrote
// - member_added: a line in a group, "authorId added userIds". Its body is
//   ''; the client writes the line from the names. Can't be edited, deleted
//   or reacted to, and sends no notification
export type MessageKind = 'text' | 'member_added';

// A saved message: what the chat service returns over HTTP
// and what the gateway delivers over the WebSocket.
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorId: string;
  kind: MessageKind;
  userIds?: string[]; // member_added: who was added. Missing for text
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
      // joined earliest takes over
      ownerId: string;
    });
