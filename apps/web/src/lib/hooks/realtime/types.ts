// Types used only by lib/hooks/realtime
import type { ChatEventContext } from '@/lib/realtime/types';
import type { useChat } from '@/lib/hooks/conversation/useChat';
import type { useConversations } from '@/lib/hooks/sidebar/useConversations';
import type { useNotifications } from '@/lib/hooks/activity/useNotifications';
import type { usePins } from '@/lib/hooks/conversation/usePins';
import type { usePresence } from './usePresence';

// what useLiveEvents needs: the hooks a live event updates, and the page's
// current situation
export type LiveEventsInput = Omit<
  ChatEventContext,
  | 'chat'
  | 'conversations'
  | 'pins'
  | 'notifications'
  | 'presence'
  | 'openConversationId'
  | 'pageVisible'
  | 'isGroupChat'
> & {
  accessToken: string | null;
  openId: string | undefined; // the open chat, if saved
  visible: boolean; // the browser tab is visible
  chat: ReturnType<typeof useChat>;
  conversations: ReturnType<typeof useConversations>;
  pins: ReturnType<typeof usePins>;
  notifications: ReturnType<typeof useNotifications>;
  presence: ReturnType<typeof usePresence>;
  // a deleted message: the page leaves edit mode if it was being edited
  onDeleted: (messageId: string) => void;
  // whose online status to watch besides the direct chats' people (the
  // open chat's person, the open group info's members)
  watchIds: string[];
};
