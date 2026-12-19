'use client';

import { handleChatEvent } from '@/lib/realtime/chatEvents';
import { presenceWatchIds } from '@/lib/conversations/chatList';
import { getMyId } from '@/lib/session';
import * as chat from '@/lib/stores/chat';
import {
  refreshConversations,
  useConversationsStore,
} from '@/lib/stores/conversations';
import { refreshNotifications } from '@/lib/stores/notifications';
import { reloadPins } from '@/lib/stores/pins';
import { resetPresence } from '@/lib/stores/presence';
import { useChatSocket } from './useChatSockets';
import { usePresenceSubscription } from './usePresenceSubscription';
import { useReconnectCatchUp } from './useReconnectCatchUp';

// Everything live on the chat page: the socket, every event it brings
// (through handleChatEvent, lib/realtime/chatEvents), fetching again what
// was missed while it was down, and whose online status to get. watchIds:
// whose status to watch besides the direct chats' people (the open chat's
// person, the open group info's members). Returns sendEvent, for what the
// page sends itself (typing…)
export function useLiveEvents(accessToken: string | null, watchIds: string[]) {
  const items = useConversationsStore((s) => s.items);
  const { sendEvent, connected, reconnects } = useChatSocket(
    accessToken,
    handleChatEvent,
  );

  // events missed while the socket was down: fetch it all again
  useReconnectCatchUp(reconnects, () => {
    chat.forget(); // prefetched pages may miss what happened while offline
    void refreshConversations();
    void chat.catchUp();
    void refreshNotifications(); // the bell: count and Activity
    reloadPins(); // pins and unpins that were missed
  });

  usePresenceSubscription(
    presenceWatchIds(items, watchIds, getMyId()),
    connected,
    sendEvent,
    resetPresence,
  );

  return { sendEvent };
}
