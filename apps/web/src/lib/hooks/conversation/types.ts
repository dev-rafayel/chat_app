// Types used only by lib/hooks/conversation
import type { MessageSearchResult } from '@chat/shared';
import type { UiMessage } from '@/lib/types';

export type Found = MessageSearchResult & {
  key: string; // which chat + text these are for
  index: number; // the match shown now: 0 = the newest
  error: string | null;
};

// what useMessageScroll works from (MessageList's props)
export type MessageScrollInput = {
  messages: UiMessage[];
  hasOlder: boolean; // more history above the oldest message shown
  loadingOlder: boolean;
  onLoadOlder: () => void;
  focusId?: string | null; // the message to scroll to and flash
  onFocused?: () => void; // found (or not there at all): clear focusId
};
