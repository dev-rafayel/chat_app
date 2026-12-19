// Types used only by lib/hooks/people
import type { GroupConversation, SearchUser, User } from '@/lib/types';
import type { ActiveChat } from '@/lib/hooks/conversation/types';

// the server calls behind one list of user ids (favorites, blocks)
export type UserIdSetApi = {
  name: string; // for the logs
  load: (token: string) => Promise<{ userIds: string[] }>;
  add: (token: string, userId: string) => Promise<void>;
  remove: (token: string, userId: string) => Promise<void>;
};

// what useChatPeople works from (this render's data)
export type ChatPeopleInput = {
  me: User | null; // the logged-in user
  people: ReadonlyMap<string, SearchUser>; // everyone the chat list knows
  active: ActiveChat | null; // the open chat
  openGroup: GroupConversation | null; // the open group, as the list has it
  isOnline: (userId: string) => boolean;
  lastSeen: (userId: string) => string | null | undefined;
};
