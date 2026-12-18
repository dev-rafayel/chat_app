import { z } from 'zod';

// Settings → Notifications: what the notification service creates for you
// (Activity, the bell and pop-ups, on every device). Everything is on until
// you change it. Sound and message previews are per device: the web app
// keeps those itself.
export const notificationSettingsSchema = z.object({
  directMessages: z.boolean(), // a message in a direct chat
  directReactions: z.boolean(), // a reaction to your message there
  groupMessages: z.boolean(), // a message in a group
  groupReactions: z.boolean(), // a reaction to your message in a group
  // someone @mentions you: notified even with groupMessages off or the
  // chat muted
  groupMentions: z.boolean(),
});

export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

// PUT /notifications/settings: only the ones that change (at least one)
export const updateNotificationSettingsSchema = notificationSettingsSchema
  .partial()
  .refine((s) => Object.values(s).some((v) => v !== undefined), {
    message: 'Nothing to update',
  });

export type NotificationSettingsUpdate = z.infer<
  typeof updateNotificationSettingsSchema
>;

// someone who never changed anything
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  directMessages: true,
  directReactions: true,
  groupMessages: true,
  groupReactions: true,
  groupMentions: true,
};
