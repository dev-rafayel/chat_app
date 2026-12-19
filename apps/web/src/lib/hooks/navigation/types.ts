// Types used only by lib/hooks/navigation
import type { ConversationItem, SearchUser } from '@/lib/types';
import type { useChat } from '@/lib/hooks/conversation/useChat';

// what useChatNavigation needs to open things
export type ChatNavigationInput = {
  chat: Pick<
    ReturnType<typeof useChat>,
    'selectUser' | 'selectGroup' | 'prefetch'
  >;
  items: ConversationItem[] | null; // the chat list
  openId: string | undefined; // the open chat, if saved
  actorOf: (userId: string) => SearchUser | null; // someone the list knows
  onOpenActivity: () => void; // the Activity tab was opened
};
