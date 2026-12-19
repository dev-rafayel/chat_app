// Types used only by lib/realtime
import type { useNotifications } from '@/lib/hooks/activity/useNotifications';
import type { usePins } from '@/lib/hooks/conversation/usePins';
import type { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';

// What the socket handler needs from the page: the current situation, plus
// the functions of each hook that an event updates. Picked one by one, so
// it's visible exactly what live events can change. (The stores in
// lib/stores, it calls itself.)
export type ChatEventContext = {
  myId: string | undefined;
  chatOnScreen: boolean; // tab visible and not covered by the profile
  pageVisible: boolean; // tab visible at all
  pins: Pick<
    ReturnType<typeof usePins>,
    'onPinned' | 'onUnpinned' | 'onEdited' | 'onDeleted'
  >;
  notifications: Pick<
    ReturnType<typeof useNotifications>,
    'onNew' | 'onRemoved' | 'onReadElsewhere' | 'onChatRead'
  >;
  notificationSettings: Pick<
    ReturnType<typeof useNotificationSettings>,
    'onChanged'
  >;
};
