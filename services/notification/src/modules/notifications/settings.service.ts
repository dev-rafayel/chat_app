import { inArray, eq, sql } from 'drizzle-orm';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
  type NotificationSettingsUpdate,
} from '@chat/shared';
import { db } from '../../db/client.js';
import { notificationSettings } from '../../db/schema.js';
import { publishToUserSafe } from '../../utils/deliver.js';

// the settings columns of a row, without user_id / updated_at
function toSettings(row: NotificationSettings): NotificationSettings {
  return {
    directMessages: row.directMessages,
    directReactions: row.directReactions,
    groupMessages: row.groupMessages,
    groupReactions: row.groupReactions,
    groupMentions: row.groupMentions,
  };
}

// GET /notifications/settings: yours (the defaults if you never changed any)
export async function getSettings(
  userId: string,
): Promise<NotificationSettings> {
  return (await settingsFor([userId])).get(userId)!;
}

// Everyone's settings in one query: a new group message checks all its
// recipients at once. Missing rows get the defaults
export async function settingsFor(
  userIds: string[],
): Promise<Map<string, NotificationSettings>> {
  const rows = userIds.length
    ? await db
        .select()
        .from(notificationSettings)
        .where(inArray(notificationSettings.userId, userIds))
    : [];
  const byUser = new Map(rows.map((r) => [r.userId, toSettings(r)]));
  return new Map(
    userIds.map((id) => [
      id,
      byUser.get(id) ?? { ...DEFAULT_NOTIFICATION_SETTINGS },
    ]),
  );
}

// PUT /notifications/settings: change the ones sent, keep the rest. One
// statement (insert, or update the row that exists), so two quick changes
// can't lose each other. Your other tabs get the result live
export async function updateSettings(
  userId: string,
  changes: NotificationSettingsUpdate,
): Promise<NotificationSettings> {
  const [row] = await db
    .insert(notificationSettings)
    .values({ ...DEFAULT_NOTIFICATION_SETTINGS, ...changes, userId })
    .onConflictDoUpdate({
      target: notificationSettings.userId,
      set: { ...changes, updatedAt: sql`now()` },
    })
    .returning();
  const settings = toSettings(row!);

  void publishToUserSafe(userId, { type: 'notification.settings', settings });
  return settings;
}

// for tests and account cleanup
export async function deleteSettings(userId: string): Promise<void> {
  await db
    .delete(notificationSettings)
    .where(eq(notificationSettings.userId, userId));
}
