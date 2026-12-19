import { logger } from '../logger';
import type { PopupOptions } from './types';

export function notificationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'Notification' in window;
}

export async function askNotificationPermission(): Promise<NotificationPermission> {
  if (!notificationSupported()) return 'denied';
  const permission = Notification.permission;
  if (permission !== 'default') return permission;

  const newPermission = await Notification.requestPermission();
  logger.info('notification permission', { permission: newPermission });
  return newPermission;
}

export function showPopup({ title, body, tag, onClick }: PopupOptions) {
  if (!notificationSupported() || Notification.permission !== 'granted') return;

  const popup = new Notification(title, { body, tag });
  popup.onclick = () => {
    window.focus();
    onClick();
    popup.close();
  };

  logger.debug('popup shown', { tag });
}
