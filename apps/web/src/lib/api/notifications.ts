import { api } from './client';
import type {
  NotificationSettings,
  NotificationSettingsUpdate,
  UnreadCountResponse,
  NotificationsPage,
} from '@chat/shared';

// the bell (Activity) and Settings → Notifications

// Settings → Notifications (saved on the account)
export function getNotificationSettings(token: string) {
  return api<{ settings: NotificationSettings }>('/notifications/settings', {
    token,
  });
}

// only the switches that change; answers with all of them

export function updateNotificationSettings(
  token: string,
  changes: NotificationSettingsUpdate,
) {
  return api<{ settings: NotificationSettings }>('/notifications/settings', {
    method: 'PUT',
    token,
    body: changes,
  });
}

export function getUnreadCount(token: string) {
  return api<UnreadCountResponse>('/notifications/unread-count', {
    token,
  });
}

export function getNotifications(token: string, before?: string) {
  const params = new URLSearchParams(before ? { before } : {}).toString();
  const query = params ? `?${params}` : '';
  return api<NotificationsPage>(`/notifications${query}`, { token });
}

export function markNotificationsRead(token: string, upTo: string) {
  return api<{ count: number }>('/notifications/read', {
    method: 'POST',
    token,
    body: { upTo },
  });
}
