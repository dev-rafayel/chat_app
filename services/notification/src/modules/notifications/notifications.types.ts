import type { z } from 'zod';
import type {
  listNotificationsRequestSchema,
  markReadRequestSchema,
} from './notifications.schemas.js';
import type { Notification } from '../../db/schema.js';

// GET /notifications
export type ListNotificationsQuery = z.infer<
  typeof listNotificationsRequestSchema
>['query'];

// POST /notifications/read
export type MarkReadBody = z.infer<typeof markReadRequestSchema>['body'];

// What a reaction event changed, for the live updates: the notification
// that was replaced or removed, and the new one. null = nothing there.
export type ReactionNotificationChange = {
  removed: Notification | null;
  added: Notification | null;
};
