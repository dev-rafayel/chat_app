// Types used only by the sidebar components
import type {
  ConversationItem,
  GroupConversation,
  SearchUser,
  User,
} from '@/lib/types';
import type { SidebarTab, SettingsView, ActivityPanelProps } from '../types';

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
  isOnline: (userId: string) => boolean; // green dot next to the name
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
  tab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  counts: SidebarTabsProps['counts'];
  settingsView: SettingsView | null; // Settings: that row is highlighted
  onOpenSettings: (view: SettingsView) => void;
  favoriteIds: ReadonlySet<string>; // for the Favorites chip
  favoritesCount: number; // shown on the Settings → Favorites row
  activity: ActivityPanelProps; // passed straight to the Activity tab
  newChatOpen: boolean; // "New chat" (find by phone) replaces the chat list
  onNewChatOpenChange: (open: boolean) => void;
  newGroupOpen: boolean; // "New group" replaces the chat list too
  onNewGroupOpenChange: (open: boolean) => void;
  onGroupCreated: (conversation: GroupConversation) => void; // open it
  // the chat list; filtered by the search box inside the sidebar
  conversations: Pick<
    ConversationListProps,
    'items' | 'loading' | 'error' | 'activeId' | 'isOnline' | 'people'
  >;
  openError: string | null; // a chat failed to open: shown above the list
  onSelectUser: (user: SearchUser) => void; // open the chat with them
  onOpenItem: (item: ConversationItem) => void; // a chat list row was clicked
  contacts: SearchUser[]; // who "New group" can pick (see the page)
  onPrefetchItem: (item: ConversationItem) => void; // see ConversationListProps.onPrefetch
};

export type Result =
  | { kind: 'found'; user: SearchUser }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };
