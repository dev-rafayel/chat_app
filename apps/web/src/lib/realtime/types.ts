// Types used only by lib/realtime
import type { SearchUser } from '@/lib/types';
import type { AppNotification } from '@chat/shared';
import type { useChat } from '@/lib/hooks/conversation/useChat';
import type { useConversations } from '@/lib/hooks/sidebar/useConversations';
import type { useNotifications } from '@/lib/hooks/activity/useNotifications';
import type { usePins } from '@/lib/hooks/conversation/usePins';
import type { usePresence } from '@/lib/hooks/realtime/usePresence';
import type { useTyping } from '@/lib/hooks/conversation/useTyping';
import type { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';

// What the socket handler needs from the page: the current situation, plus
// the functions of each hook that an event updates. Picked one by one, so
// it's visible exactly what live events can change.

export type ChatEventContext = {
  myId: string | undefined;
  openConversationId: string | undefined; // the chat on the right, if saved
  chatOnScreen: boolean; // tab visible and not covered by the profile
  pageVisible: boolean; // tab visible at all
  chat: Pick<
    ReturnType<typeof useChat>,
    'receive' | 'applyEdit' | 'applyReactions' | 'close' | 'forget'
  > & {
    // a deleted message (the page also leaves edit mode if it was being edited)
    onDeleted: (messageId: string) => void;
  };
  conversations: Pick<
    ReturnType<typeof useConversations>,
    | 'onMessage'
    | 'onMessageUpdated'
    | 'onMessageDeleted'
    | 'onRead'
    | 'onCreated'
    | 'onMemberLeft'
    | 'onRenamed'
    | 'onPhotoChanged'
    | 'onAdminChanged'
    | 'onAdminDismissed'
    | 'onMuted'
  >;
  pins: Pick<
    ReturnType<typeof usePins>,
    'onPinned' | 'onUnpinned' | 'onEdited' | 'onDeleted'
  >;
  typing: Pick<ReturnType<typeof useTyping>, 'onTyping' | 'clear'>;
  presence: Pick<ReturnType<typeof usePresence>, 'onPresence'>;
  notifications: Pick<
    ReturnType<typeof useNotifications>,
    'onNew' | 'onRemoved' | 'onReadElsewhere' | 'onChatRead'
  >;
  notificationSettings: Pick<
    ReturnType<typeof useNotificationSettings>,
    'onChanged'
  >;
  // a group (true) or a direct chat, from the chat list: which device
  // settings (sound) apply
  isGroupChat: (conversationId: string) => boolean;
  actorOf: (actorId: string) => SearchUser | null;
  openNotification: (n: AppNotification) => void;
};
