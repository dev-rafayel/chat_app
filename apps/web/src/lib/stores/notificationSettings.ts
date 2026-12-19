import { create } from 'zustand';
import type { NotificationSettings } from '@chat/shared';
import { getNotificationSettings, updateNotificationSettings } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { getAccessToken } from '@/lib/session';

// Settings → Notifications saved on the account (the notification service
// creates notifications by them, for every device). null = still loading.
// This browser's own switches are in lib/notifications/deviceSettings
const initial = {
  settings: null as NotificationSettings | null,
  error: null as string | null,
};
export const useNotificationSettingsStore = create(() => initial);
const { setState: set, getState: get } = useNotificationSettingsStore;

// switches whose request is still running (a 2nd click waits)
const pending = new Set<keyof NotificationSettings>();

export async function loadNotificationSettings(token: string) {
  try {
    const { settings } = await getNotificationSettings(token);
    set({ settings });
  } catch (err) {
    set({ error: getErrorMessage(err) });
    logger.warn('notification settings load failed', errorContext(err));
  }
}

// switch `key` to `value` (or back, if saving fails)
const put = (key: keyof NotificationSettings, value: boolean) =>
  set((s) => ({ settings: s.settings && { ...s.settings, [key]: value } }));

// one switch: moves at once, moves back if saving fails
export async function changeNotificationSetting(
  key: keyof NotificationSettings,
  value: boolean,
) {
  const token = getAccessToken();
  if (!token || !get().settings || pending.has(key)) return;
  pending.add(key);
  set({ error: null });
  put(key, value);
  try {
    const { settings } = await updateNotificationSettings(token, {
      [key]: value,
    });
    set({ settings });
    logger.info('notification setting changed', { key, value });
  } catch (err) {
    put(key, !value);
    set({ error: getErrorMessage(err) });
    logger.warn('notification setting failed', { key, ...errorContext(err) });
  } finally {
    pending.delete(key);
  }
}

// socket notification.settings: changed in another tab
export const onSettingsChanged = (settings: NotificationSettings) =>
  set({ settings });

export function resetNotificationSettings() {
  pending.clear();
  set(initial);
}
