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
