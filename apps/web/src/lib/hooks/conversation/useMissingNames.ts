'use client';

import { useEffect, useRef } from 'react';
import type { UiMessage } from '@/lib/types';

// An open group can mention people the chat list doesn't know: someone who
// left but wrote messages, or "Ann removed Bob". Loads their names (once
// per set of ids). loadPeople goes through a ref: the effect runs when the
// ids change, not on every render (the function is new each time)
export function useMissingNames(
  isGroup: boolean,
  messages: UiMessage[],
  known: ReadonlyMap<string, unknown>,
  loadPeople: (ids: string[]) => Promise<void>,
) {
  const missingKey = isGroup
    ? [...new Set(messages.flatMap((m) => [m.authorId, ...(m.userIds ?? [])]))]
        .filter((id) => !known.has(id))
        .join(',')
    : '';

  const loadRef = useRef(loadPeople);
  useEffect(() => {
    loadRef.current = loadPeople;
  });
  useEffect(() => {
    if (missingKey) void loadRef.current(missingKey.split(','));
  }, [missingKey]);
}
