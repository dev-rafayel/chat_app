// Constants used only by lib/notifications
import type { DeviceSettings } from '@/lib/types';

// this device's notification settings (deviceSettings.ts): where they're
// kept in localStorage, and what they are before anything is chosen
export const DEVICE_SETTINGS_KEY = 'chat.notifications.device';

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  directSound: true,
  groupSound: true,
  showPreview: true,
};

// the notification sound (notificationSound.ts)
export const SOUND_NOTES_HZ = [880, 1320]; // A5, then E6

export const SOUND_NOTE_GAP_S = 0.12; // the 2nd note starts this much later

export const SOUND_NOTE_LENGTH_S = 0.18;

export const SOUND_VOLUME = 0.15; // quiet: 0..1
