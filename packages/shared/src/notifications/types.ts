// A notification as clients get it (live over the WebSocket, and later from
// GET /notifications). Not "Notification": the browser already has one.
export type AppNotification = {
  id: string;
  type: 'dm_received';
  actorId: string; // who did it (the message author)
  conversationId: string;
  messageId: string;
  preview: string;
  createdAt: string; // ISO date
  readAt: string | null; // null = unread
};

// Response of GET /notifications/unread-count
export type UnreadCountResponse = {
  count: number;
};

// Response of GET /notifications?before=&limit=
export type NotificationsPage = {
  notifications: AppNotification[]; // newest → oldest
  nextCursor: string | null; // ?before= for older ones; null = no more
};
