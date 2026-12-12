import type { z } from 'zod';
import type {
  listNotificationsRequestSchema,
  markReadRequestSchema,
} from './notifications.schemas.js';

// GET /notifications
export type ListNotificationsQuery = z.infer<
  typeof listNotificationsRequestSchema
>['query'];

// POST /notifications/read
export type MarkReadBody = z.infer<typeof markReadRequestSchema>['body'];
