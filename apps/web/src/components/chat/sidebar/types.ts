// Types used only by the sidebar components
import type { ConversationItem, SearchUser, User } from '@/lib/types';
import type { SidebarTab, ActivityPanelProps } from '../types';

export type ChatSearchProps = {
  query: string;
  onQueryChange: (q: string) => void;
  onNewChat: () => void; // the contact+ button: opens the "New chat" panel
};

export type NewChatPanelProps = {
  myId: string; // your own number finds you: shown as "That's you"
  onSelect: (user: SearchUser) => void; // open the chat with them
  onNewGroup: () => void; // the "New group" row: opens that panel instead
  onClose: () => void; // ← back to the chat list
};

export type SidebarHeaderProps = {
  user: { displayName: string | null; username: string };
  onLogout: () => void;
};

export type ConversationListProps = {
  items: ConversationItem[] | null;
  loading: boolean;
  error: string | null;
  activeId?: string; // the open conversation, highlighted; none when no chat is open
  onSelect: (item: ConversationItem) => void; // a row was clicked: open it
  // the pointer rested on a row (or it got focus / a touch): it'll likely be
  // opened, so its messages can be fetched now
  onPrefetch?: (item: ConversationItem) => void;
  emptyText: string; // shown when items is empty (depends on search / chip)
  people: ReadonlyMap<string, SearchUser>; // names for group previews
  myId: string; // your own messages in a group preview: "You: …"
};

// the chips above the chat list: which chats to show
export type ChatFilter = 'all' | 'unread' | 'favorites';

export type ChatFiltersProps = {
  active: ChatFilter;
  onChange: (filter: ChatFilter) => void;
};

export type SidebarTabsProps = {
  active: SidebarTab;
  onChange: (tab: SidebarTab) => void;
  // red badges on the icons; 0 or missing = none.
  // chats: how many PEOPLE have unread messages (not how many messages),
  // activity: unread notifications
  counts: Partial<Record<SidebarTab, number>>;
};

// the left column (components/chat/Sidebar.tsx)
export type SidebarProps = {
  user: User;
  onLogout: () => void;
  onTabChange: (tab: SidebarTab) => void;
  counts: SidebarTabsProps['counts'];
  favoritesCount: number; // shown on the Settings → Favorites row
  activity: ActivityPanelProps; // passed straight to the Activity tab
  contacts: SearchUser[]; // who "New group" can pick (see the page)
};

export type Result =
  | { kind: 'found'; user: SearchUser }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };
