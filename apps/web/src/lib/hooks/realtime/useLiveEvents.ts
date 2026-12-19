'use client';

import { handleChatEvent } from '@/lib/realtime/chatEvents';
import { presenceWatchIds } from '@/lib/conversations/chatList';
import * as chat from '@/lib/stores/chat';
import {
  refreshConversations,
  useConversationsStore,
} from '@/lib/stores/conversations';
import { resetPresence } from '@/lib/stores/presence';
import { useChatSocket } from './useChatSockets';
import { usePresenceSubscription } from './usePresenceSubscription';
import { useReconnectCatchUp } from './useReconnectCatchUp';
import type { LiveEventsInput } from './types';

// Everything live on the chat page: the socket, every event it brings
// (through handleChatEvent, lib/realtime/chatEvents), fetching again what
// was missed while it was down, and whose online status to get. Returns
// sendEvent, for what the page sends itself (typing…)
export function useLiveEvents({
  accessToken,
  visible,
  watchIds,
  ...ctx // the rest of handleChatEvent's context, passed as is
}: LiveEventsInput) {
  const items = useConversationsStore((s) => s.items);

  const { sendEvent, connected, reconnects } = useChatSocket(accessToken, (e) =>
    handleChatEvent(e, { ...ctx, pageVisible: visible }),
  );

  // events missed while the socket was down: fetch it all again
  useReconnectCatchUp(reconnects, () => {
    chat.forget(); // prefetched pages may miss what happened while offline
    void refreshConversations();
    void chat.catchUp();
    void ctx.notifications.refresh(); // the bell: count and Activity
    ctx.pins.reload(); // pins and unpins that were missed
  });

  usePresenceSubscription(
    presenceWatchIds(items, watchIds, ctx.myId),
    connected,
    sendEvent,
    resetPresence,
  );

  return { sendEvent };
}
