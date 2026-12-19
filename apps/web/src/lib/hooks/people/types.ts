// Types used only by lib/hooks/people
import type { GroupConversation, SearchUser, User } from '@/lib/types';
import type { ActiveChat } from '@/lib/stores/types';

// what useChatPeople works from (this render's data)
export type ChatPeopleInput = {
  me: User | null; // the logged-in user
  people: ReadonlyMap<string, SearchUser>; // everyone the chat list knows
  active: ActiveChat | null; // the open chat
  openGroup: GroupConversation | null; // the open group, as the list has it
  isOnline: (userId: string) => boolean;
  lastSeen: (userId: string) => string | null | undefined;
};
