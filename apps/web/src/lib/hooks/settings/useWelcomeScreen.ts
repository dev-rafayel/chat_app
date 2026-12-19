'use client';

import { useState } from 'react';
import type { User } from '@/lib/types';

// The welcome screen ("pick a display name") opens when the user has no
// display name yet. It stays open after the name is saved (displayName is
// set) until its leave animation ends, so it can't simply be
// `displayName === null`. (Adjusting state while rendering when a value
// changes: React's pattern for this, instead of an effect.)
export function useWelcomeScreen(user: User | null) {
  const needsName = !!user && user.displayName === null;
  const [open, setOpen] = useState(needsName);
  const [prevNeedsName, setPrevNeedsName] = useState(needsName);
  if (needsName !== prevNeedsName) {
    setPrevNeedsName(needsName);
    if (needsName) setOpen(true);
  }
  return { open, close: () => setOpen(false) };
}
