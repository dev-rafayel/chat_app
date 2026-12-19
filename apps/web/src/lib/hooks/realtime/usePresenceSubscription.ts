'use client';

import { useEffect } from 'react';
import type { ClientEvent } from '@chat/shared';

// Tells the gateway whose online status to send (presence.subscribe), again
// whenever the list of people changes or the socket reconnects. No socket:
// forget the statuses (they can't be trusted)
export function usePresenceSubscription(
  userIds: string[],
  connected: boolean,
  sendEvent: (event: ClientEvent) => void,
  reset: () => void,
) {
  const key = userIds.join(','); // a string: the same ids = the same key
  useEffect(() => {
    if (!connected) {
      reset();
      return;
    }
    sendEvent({
      type: 'presence.subscribe',
      userIds: key ? key.split(',') : [],
    });
  }, [connected, key, sendEvent, reset]);
}
