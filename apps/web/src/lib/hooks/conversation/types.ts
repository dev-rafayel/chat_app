// Types used only by lib/hooks/conversation
import type { MessageSearchResult } from '@chat/shared';

export type Found = MessageSearchResult & {
  key: string; // which chat + text these are for
  index: number; // the match shown now: 0 = the newest
  error: string | null;
};
