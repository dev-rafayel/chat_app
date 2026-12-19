// Types used only by lib/hooks/realtime
import type { ChatEventContext } from '@/lib/realtime/types';
import type { useNotifications } from '@/lib/hooks/activity/useNotifications';
import type { usePins } from '@/lib/hooks/conversation/usePins';

// what useLiveEvents needs: the hooks a live event updates (the stores it
// reaches itself), and the page's current situation
export type LiveEventsInput = Omit<
  ChatEventContext,
  'pins' | 'notifications' | 'pageVisible'
> & {
  accessToken: string | null;
  visible: boolean; // the browser tab is visible
  pins: ReturnType<typeof usePins>;
  notifications: ReturnType<typeof useNotifications>;
  // whose online status to watch besides the direct chats' people (the
  // open chat's person, the open group info's members)
  watchIds: string[];
};
