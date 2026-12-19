import { useSyncExternalStore } from 'react';
import type { DeviceSettings } from '@/lib/types';
import { DEFAULT_DEVICE_SETTINGS, DEVICE_SETTINGS_KEY } from './constants';

// the last stored text and what it parsed to: the same object until it
// changes (useSyncExternalStore needs that, or it re-renders forever)
let cachedRaw: string | null | undefined;
let cached: DeviceSettings = DEFAULT_DEVICE_SETTINGS;

// The current settings. Also usable outside React (the pop-up code)
export function readDeviceSettings(): DeviceSettings {
  if (typeof window === 'undefined') return DEFAULT_DEVICE_SETTINGS; // server render
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(DEVICE_SETTINGS_KEY);
  } catch {
    return DEFAULT_DEVICE_SETTINGS; // storage blocked (e.g. some private modes)
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = { ...DEFAULT_DEVICE_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      cached = DEFAULT_DEVICE_SETTINGS; // broken value: start over
    }
  }
  return cached;
}

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // another tab changed it
  const onStorage = (e: StorageEvent) => {
    if (e.key === DEVICE_SETTINGS_KEY) onChange();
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
      DEVICE_SETTINGS_KEY,
      JSON.stringify({ ...readDeviceSettings(), [key]: value }),
    );
  } catch {
    return; // can't be saved here: nothing changes
  }
  listeners.forEach((l) => l()); // this tab (storage only fires in others)
}

// for components: re-renders when a setting changes (here or in another tab)
export function useDeviceSettings(): DeviceSettings {
  return useSyncExternalStore(
    subscribe,
    readDeviceSettings,
    () => DEFAULT_DEVICE_SETTINGS,
  );
}
