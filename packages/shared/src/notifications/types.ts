// Fields every notification has, whatever its type.
type NotificationBase = {
  id: string;
  actorId: string; // who did it (sent the message, or reacted)
  conversationId: string;
  messageId: string; // the message it is about
  preview: string; // start of that message's text
  createdAt: string; // ISO date
  readAt: string | null; // null = unread
};

export type AppNotification =
  // someone sent you a message
  | (NotificationBase & { type: 'dm_received'; emoji: null })
  // someone @mentioned you in a group (instead of dm_received)
  | (NotificationBase & { type: 'mention'; emoji: null })
  // someone reacted to your message
  | (NotificationBase & { type: 'reaction'; emoji: string });

// Response of GET /notifications/unread-count
export type UnreadCountResponse = {
  count: number;
};

// Response of GET /notifications?before=&limit=
export type NotificationsPage = {
  notifications: AppNotification[]; // newest → oldest
  nextCursor: string | null; // ?before= for older ones; null = no more
};
