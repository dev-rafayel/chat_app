import { useSyncExternalStore } from 'react';

// Settings → Notifications that belong to THIS device (browser), not the
// account: whether a notification plays a sound, and whether pop-ups show
// the message text. Kept in localStorage; every tab of this browser sees a
// change (the storage event)
export type DeviceSettings = {
  directSound: boolean;
  groupSound: boolean;
  showPreview: boolean; // the pop-up shows the text (off: "New message")
};

const KEY = 'chat.notifications.device';
const DEFAULTS: DeviceSettings = {
  directSound: true,
  groupSound: true,
  showPreview: true,
};

// the last stored text and what it parsed to: the same object until it
// changes (useSyncExternalStore needs that, or it re-renders forever)
let cachedRaw: string | null | undefined;
let cached: DeviceSettings = DEFAULTS;

// The current settings. Also usable outside React (the pop-up code)
export function readDeviceSettings(): DeviceSettings {
  if (typeof window === 'undefined') return DEFAULTS; // server render
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return DEFAULTS; // storage blocked (e.g. some private modes)
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      cached = DEFAULTS; // broken value: start over
    }
  }
  return cached;
}

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // another tab changed it
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function setDeviceSetting(key: keyof DeviceSettings, value: boolean) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...readDeviceSettings(), [key]: value }),
    );
  } catch {
    return; // can't be saved here: nothing changes
  }
  listeners.forEach((l) => l()); // this tab (storage only fires in others)
}

// for components: re-renders when a setting changes (here or in another tab)
export function useDeviceSettings(): DeviceSettings {
  return useSyncExternalStore(subscribe, readDeviceSettings, () => DEFAULTS);
}
