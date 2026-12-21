import type {
  ChatMessage,
  Conversation,
  MessageReaction,
  PinnedMessage,
} from '../chat/types.js';
import type { AppNotification } from '../notifications/types.js';
import type { NotificationSettings } from '../notifications/settings.js';

// Events the server sends to clients. Messages are still sent with
// POST /messages; the chat service saves them and publishes message.new.

export type NewMessageEvent = {
  type: 'message.new';
  message: ChatMessage;
};

// a message was edited: replace the one with the same id on the screen
export type MessageUpdatedEvent = {
  type: 'message.updated';
  message: ChatMessage;
};

// a message was deleted: remove it from the screen (and from the chat list
// preview if it was the last one)
export type MessageDeletedEvent = {
  type: 'message.deleted';
  conversationId: string;
  messageId: string;
};

// a message's reactions changed: replace its whole list with this one.
// The full list, not "+❤️": if events arrive out of order or one is
// missed, the next one still leaves the right state
export type MessageReactionsEvent = {
  type: 'message.reactions';
  conversationId: string;
  messageId: string;
  reactions: MessageReaction[];
};

// "fromUserId is typing in conversationId" (not saved anywhere).
// fromUserId: so a group can show who is typing
export type TypingEvent = {
  type: 'typing';
  conversationId: string;
  fromUserId: string;
};

// a user's status, as one viewer may see it
export type PresenceStatus = {
  online: boolean;
  // when they went offline (ISO). null: online, unknown, or hidden from you
  // (they hide their online status, or one of you blocked the other)
  lastSeenAt: string | null;
};

// "userId is online / offline" (to sockets that watch userId)
export type PresenceEvent = PresenceStatus & {
  type: 'presence';
  userId: string;
};

export type ServerErrorCode = 'INVALID_EVENT';

export type ServerErrorEvent = {
  type: 'error';
  code: ServerErrorCode;
  message: string;
};

// you were added to a new group: put it in the chat list.
// Only for groups: a direct chat comes with its first message (message.new)
export type ConversationCreatedEvent = {
  type: 'conversation.created';
  conversation: Conversation;
};

// userId left the group, or its admin removed them (removed): drop them
// from its members (the admin may have changed too, if the admin left).
// Sent to the members still in it, and to userId's own tabs. There: left =
// drop the group; removed = it stays, read-only (fetch it again)
export type ConversationMemberLeftEvent = {
  type: 'conversation.member_left';
  conversationId: string;
  userId: string;
  removed: boolean;
};

// the group's admin added people (userIds): they're its members now. Sent to
// the members who were already in it; the new ones get conversation.created
export type ConversationMembersAddedEvent = {
  type: 'conversation.members_added';
  conversationId: string;
  userIds: string[];
};

// an admin made userId an admin too (the ones before stay admins). To all
// its members
export type ConversationAdminChangedEvent = {
  type: 'conversation.admin_changed';
  conversationId: string;
  userId: string; // the new admin
};

// an admin took the role away from userId (a member now). To all its members
export type ConversationAdminDismissedEvent = {
  type: 'conversation.admin_dismissed';
  conversationId: string;
  userId: string; // no longer an admin
};

// someone pinned a message: to everyone in its chat. The chat also gets
// a "pinned" line (message.new)
export type MessagePinnedEvent = {
  type: 'message.pinned';
  conversationId: string;
  pin: PinnedMessage;
};

// someone unpinned it (or it was deleted: then only message.deleted comes)
export type MessageUnpinnedEvent = {
  type: 'message.unpinned';
  conversationId: string;
  messageId: string;
};

// you changed Settings → Notifications (to your other tabs)
export type NotificationSettingsEvent = {
  type: 'notification.settings';
  settings: NotificationSettings;
};

// you pinned or unpinned a chat (to your own tabs: the others follow)
export type ConversationPinnedEvent = {
  type: 'conversation.pinned';
  conversationId: string;
  pinnedAt: string | null; // null: unpinned
};

// you muted or unmuted a chat (to your own tabs: the others follow)
export type ConversationMutedEvent = {
  type: 'conversation.muted';
  conversationId: string;
  muted: boolean;
};

// you deleted a direct chat ("Delete chat", only for you): your other tabs
// drop it from the list too. It comes back when someone writes in it again
export type ConversationClearedEvent = {
  type: 'conversation.cleared';
  conversationId: string;
};

// an admin changed the group's switches (who can send, who can add). To
// all its members: both values, as they are now
export type ConversationSettingsChangedEvent = {
  type: 'conversation.settings_changed';
  conversationId: string;
  onlyAdminsSend: boolean;
  onlyAdminsAdd: boolean;
};

// the group's admin gave it a new title. To all its members
export type ConversationRenamedEvent = {
  type: 'conversation.renamed';
  conversationId: string;
  title: string;
};

// an admin set a new group photo (avatarUrl) or removed it (null). To all
// its members
export type ConversationPhotoChangedEvent = {
  type: 'conversation.photo_changed';
  conversationId: string;
  avatarUrl: string | null;
};

export type ConversationReadEvent = {
  type: 'conversation.read';
  conversationId: string;
  messageId: string;
};

// a new notification for you: add it to the bell, unread count + 1
export type NotificationNewEvent = {
  type: 'notification.new';
  notification: AppNotification;
};

// a notification was removed (its message was deleted): drop it from the
// bell; if it was unread, unread count - 1
export type NotificationRemovedEvent = {
  type: 'notification.removed';
  notificationId: string;
  wasUnread: boolean;
};

// the bell was opened in one of your tabs: in every tab, mark the ones with
// createdAt <= upTo as read and set the bell number to unreadCount
export type NotificationReadEvent = {
  type: 'notification.read';
  upTo: string; // ISO date
  unreadCount: number;
};

// you read a chat: in every tab, mark that chat's notifications with
// messageId <= upToMessageId as read and set the bell number to unreadCount
export type NotificationChatReadEvent = {
  type: 'notification.chat_read';
  conversationId: string;
  upToMessageId: string;
  unreadCount: number;
};

export type ServerEvent =
  | NewMessageEvent
  | MessageUpdatedEvent
  | MessageDeletedEvent
  | MessageReactionsEvent
  | TypingEvent
  | PresenceEvent
  | ServerErrorEvent
  | ConversationCreatedEvent
  | ConversationMemberLeftEvent
  | ConversationMembersAddedEvent
  | ConversationRenamedEvent
  | ConversationPhotoChangedEvent
  | ConversationAdminChangedEvent
  | ConversationAdminDismissedEvent
  | ConversationMutedEvent
  | ConversationPinnedEvent
  | ConversationClearedEvent
  | ConversationSettingsChangedEvent
  | MessagePinnedEvent
  | MessageUnpinnedEvent
  | ConversationReadEvent
  | NotificationNewEvent
  | NotificationSettingsEvent
  | NotificationRemovedEvent
  | NotificationReadEvent
  | NotificationChatReadEvent;
