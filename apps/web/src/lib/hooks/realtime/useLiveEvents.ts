'use client';

import { handleChatEvent } from '@/lib/realtime/chatEvents';
import { isGroupChat, presenceWatchIds } from '@/lib/conversations/chatList';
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
  myId,
  openId,
  chatOnScreen,
  visible,
  chat,
  conversations,
  pins,
  notifications,
  presence,
  onDeleted,
  watchIds,
  ...rest // the rest of handleChatEvent's context, passed as is
}: LiveEventsInput) {
  const { items } = conversations;

  const { sendEvent, connected, reconnects } = useChatSocket(accessToken, (e) =>
    handleChatEvent(e, {
      ...rest,
      myId,
      openConversationId: openId,
      chatOnScreen,
      pageVisible: visible,
      chat: { ...chat, onDeleted },
      conversations,
      pins,
      notifications,
      presence,
      isGroupChat: (id) => isGroupChat(items, id),
    }),
  );

  // events missed while the socket was down: fetch it all again
  useReconnectCatchUp(reconnects, () => {
    chat.forget(); // prefetched pages may miss what happened while offline
    conversations.refresh();
    void chat.catchUp();
    void notifications.refresh(); // the bell: count and Activity
    pins.reload(); // pins and unpins that were missed
  });

  usePresenceSubscription(
    presenceWatchIds(items, watchIds, myId),
    connected,
    sendEvent,
    presence.reset,
  );

  return { sendEvent };
}
