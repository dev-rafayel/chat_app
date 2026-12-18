import { z } from 'zod';
import { updateNotificationSettingsSchema } from '@chat/shared';
import {
  NOTIFICATIONS_PAGE_DEFAULT,
  NOTIFICATIONS_PAGE_MAX,
} from './notifications.constants.js';
import { cursorSchema } from './notifications.cursor.js';

// GET /notifications?before=&limit=
export const listNotificationsRequestSchema = z.object({
  query: z.object({
    before: cursorSchema.optional(), // nextCursor of the previous page
    limit: z.coerce // "20" -> 20
      .number()
      .int()
      .min(1)
      .max(NOTIFICATIONS_PAGE_MAX)
      .default(NOTIFICATIONS_PAGE_DEFAULT),
  }),
});

// POST /notifications/read { upTo }
export const markReadRequestSchema = z.object({
  body: z.object({
    // createdAt of the newest notification the user has seen (the 1st one
    // in the list). A time, not an id: still works if that one was deleted.
    upTo: z.iso.datetime(),
  }),
});

// PUT /notifications/settings { directMessages?, …, groupMentions? }
export const updateSettingsRequestSchema = z.object({
  body: updateNotificationSettingsSchema,
});
