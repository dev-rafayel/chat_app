import { useEffect, useRef, useState } from 'react';
import type { NotificationSettings } from '@chat/shared';
import { getNotificationSettings, updateNotificationSettings } from '../../api';
import { getErrorMessage } from '../../formErrors';
import { errorContext, logger } from '../../logger';

// Settings → Notifications saved on the account (the notification service
// creates notifications by them, for every device). null = still loading
export function useNotificationSettings(token: string | null) {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  // switches whose request is still running (a 2nd click waits)
  const pending = useRef(new Set<keyof NotificationSettings>());

  useEffect(() => {
    if (!token) return;
    getNotificationSettings(token)
      .then(({ settings }) => setSettings(settings))
      .catch((err) => {
        setError(getErrorMessage(err));
        logger.warn('notification settings load failed', errorContext(err));
      });
  }, [token]);

  // one switch: moves at once, moves back if saving fails
  async function change(key: keyof NotificationSettings, value: boolean) {
    if (!token || !settings || pending.current.has(key)) return;
    pending.current.add(key);
    setError(null);
    setSettings((prev) => prev && { ...prev, [key]: value });
    try {
      const res = await updateNotificationSettings(token, { [key]: value });
      setSettings(res.settings);
      logger.info('notification setting changed', { key, value });
    } catch (err) {
      setSettings((prev) => prev && { ...prev, [key]: !value });
      setError(getErrorMessage(err));
      logger.warn('notification setting failed', { key, ...errorContext(err) });
    } finally {
      pending.current.delete(key);
    }
  }

  // socket notification.settings: changed in another tab
  function onChanged(next: NotificationSettings) {
    setSettings(next);
  }

  return { settings, error, change, onChanged };
}
