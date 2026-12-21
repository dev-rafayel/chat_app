import type { z } from 'zod';
import type {
  addMembersSchema,
  createGroupSchema,
  renameGroupSchema,
  makeAdminSchema,
  muteSchema,
  pinChatSchema,
  groupSettingsSchema,
  privacySettingsSchema,
} from './conversations.js';
import type {
  DELETE_SCOPES,
  editMessageSchema,
  sendMessageSchema,
} from './messages.js';

// - text: what someone wrote
// The rest are lines in a group about what authorId did. The client writes
// the sentence from the names. They can't be edited, deleted or reacted to,
// and notify nobody:
// - member_added: "authorId added userIds" (body '')
// - member_removed: "authorId removed userIds" (body '')
// - member_left: "authorId left" (body '')
// - title_changed: "authorId renamed the group to body"
// - group_created: "authorId created the group body" (its first line)
// - admin_changed: "authorId made userIds[0] an admin" (body '')
// - admin_dismissed: "authorId dismissed userIds[0] as admin" (body '')
// - message_pinned: "authorId pinned replyTo" (body ''; replyTo is the
//   pinned message, as for a reply)
export type MessageKind =
  | 'text'
  | 'member_added'
  | 'member_removed'
  | 'member_left'
  | 'title_changed'
  | 'group_created'
  | 'admin_changed'
  | 'admin_dismissed'
  | 'message_pinned'
  | 'photo_changed';

// A saved message: what the chat service returns over HTTP
// and what the gateway delivers over the WebSocket.
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorId: string;
  kind: MessageKind;
  userIds?: string[]; // member_added / member_removed / admin_changed: who. Missing otherwise
  body: string;
  clientMsgId: string;
  createdAt: string; // ISO date, e.g. "2026-12-05T12:00:00.000Z"
  editedAt: string | null; // ISO date of the last edit; null = never edited
  // Only in history pages. Missing = "not included here", NOT "none":
  // message.new / message.updated leave it out, and the client keeps what
  // it has. Reactions change only through message.reactions events.
  reactions?: MessageReaction[];
  // the message this one answers (a quote above the bubble). Missing = not
  // a reply. The quoted message can be deleted later: then deleted is true
  // and only its id is left
  replyTo?: ReplyPreview;
  // groups: who the text @mentions (they get a "mentioned you"
  // notification). Missing = nobody
  mentionIds?: string[];
  // the author deleted their account: body is '' (the text stays in the
  // DB, it's a soft delete) and the app shows "Message unavailable"
  unavailable?: true;
};

// A pinned message of a chat (GET /conversations/:conversationId/pins)
export type PinnedMessage = {
  // unavailable: as in ChatMessage
  message: { id: string; authorId: string; body: string; unavailable?: true };
  pinnedBy: string; // who pinned it
  pinnedAt: string; // ISO date
};

// Response of GET /conversations/:conversationId/pins: all of them,
// newest pin first
export type PinsResponse = { pins: PinnedMessage[] };

// What a reply shows of the message it answers
export type ReplyPreview =
  // unavailable: as in ChatMessage
  | {
      id: string;
      deleted: false;
      authorId: string;
      body: string;
      unavailable?: true;
    }
  | { id: string; deleted: true };

export type DeleteScope = (typeof DELETE_SCOPES)[number];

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
export type MakeAdminInput = z.infer<typeof makeAdminSchema>;
export type MuteInput = z.infer<typeof muteSchema>;
export type PinChatInput = z.infer<typeof pinChatSchema>;
export type GroupSettingsInput = z.infer<typeof groupSettingsSchema>;
export type PrivacySettings = z.infer<typeof privacySettingsSchema>;
export type GroupAddPolicy = PrivacySettings['groupAdd'];

// Response of GET /conversations/:conversationId/messages/search?q=
// The newest matches first, at most SEARCH_RESULTS_MAX. Only ids and who /
// when: the list loads the messages themselves when it jumps to one
export type MessageSearchResult = {
  matches: { id: string; authorId: string; createdAt: string }[];
  more: boolean; // there are older matches than these (type more words)
};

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
  unavailable?: true; // as in ChatMessage
};

export type ConversationType = 'direct' | 'group';

type ConversationBase = {
  id: string;
  lastMessageAt: string | null;
  createdAt: string;
  lastMessage: LastMessage | null; // null until the first message is saved
  unreadCount: number;
  // you muted it: no notifications from it (a mention still gets through)
  muted: boolean;
  // you pinned it to the top of your list (ISO time; newest pin first).
  // null: not pinned
  pinnedAt: string | null;
};

// A chat in GET /conversations. `type` says which kind:
// - direct: you and one other person
// - group: a title and its members (memberIds includes you)
export type Conversation =
  | (ConversationBase & { type: 'direct'; otherUserId: string })
  | (ConversationBase & {
      type: 'group';
      title: string;
      // the group photo (/conversations/photos/<file>); null = the group icon
      avatarUrl: string | null;
      memberIds: string[];
      // the admins (the `owner` role): they may add, remove and rename, and
      // make more admins. Starts as [the creator]; never empty: if the last
      // admin leaves, the member who joined earliest becomes one. [] when
      // you were removed
      adminIds: string[];
      // the admin removed you: the group stays in your list, read-only. Its
      // history stops at the "removed you" line, memberIds is [], and you
      // can't send, react, edit or delete. Leaving deletes it from your list
      removed: boolean;
      // set by the admins: only they can write (members get a 403), and
      // only they can add people (false: any member can)
      onlyAdminsSend: boolean;
      onlyAdminsAdd: boolean;
    });
