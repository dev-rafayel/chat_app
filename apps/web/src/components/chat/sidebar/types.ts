// Types used only by the sidebar components
import type { ConversationItem, SearchUser, User } from '@/lib/types';
import type { SidebarTab } from '../types';

export type ChatSearchProps = {
  query: string;
  onQueryChange: (q: string) => void;
  onNewChat: () => void; // the contact+ button: opens the "New chat" panel
};

export type NewChatPanelProps = {
  myId: string; // your own number finds you: shown as "That's you"
  // the people you have direct chats with, most recent chat first
  contacts: SearchUser[];
  onSelect: (user: SearchUser) => void; // open the chat with them
  onNewGroup: () => void; // the "New group" row: opens that panel instead
  onClose: () => void; // ← back to the chat list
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
  // select mode: the picked chats' ids (undefined: not selecting). A click
  // then picks / unpicks the row instead of opening it
  selectedIds?: ReadonlySet<string>;
  onToggleSelect?: (conversationId: string) => void;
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
  // phones: something is open on the right, which then takes the screen
  hiddenOnPhone: boolean;
  user: User;
  favoritesCount: number; // shown on the Settings → Favorites row
  contacts: SearchUser[]; // who "New group" can pick (see the page)
};

export type Result =
  | { kind: 'found'; user: SearchUser }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };

// what a chat's menu asks before doing (a dialog, not window.confirm)
export type ChatConfirm = 'block' | 'delete' | 'leave' | 'deleteRemoved';

// right-click (or Enter / long-press) on a chat in the list
export type ChatMenuProps = {
  item: ConversationItem;
  x: number; // where it opens (px from the window's left / top)
  y: number;
  onClose: () => void;
  onAskConfirm: (kind: ChatConfirm) => void; // Block / Delete / Leave
};

export type ChatConfirmDialogProps = {
  item: ConversationItem;
  kind: ChatConfirm;
  onClose: () => void;
};

// New chat's parts
export type PersonRowProps = {
  user: SearchUser;
  onSelect: (user: SearchUser) => void;
};
export type ActionRowProps = {
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
};
export type NewChatSectionProps = {
  title: string; // "Recent", "A", …
  headingRef?: (el: HTMLElement | null) => void; // for the letter index
  children: React.ReactNode;
};
// a typed "+374 91 234567": the row that looks it up, then who it is
export type PhoneLookupProps = {
  phone: string;
  finding: boolean;
  result: Result | null;
  myId: string;
  onFind: () => void;
  onSelect: (user: SearchUser) => void;
};

// New chat → Find by phone number
export type PhoneSearchProps = {
  myId: string; // your own number finds you: shown as "That's you"
  onSelect: (user: SearchUser) => void; // open the chat with them
  onBack: () => void; // ← back to New chat
};

// the row above the chat list: "…" (Select chats) and the title. While
// selecting: Cancel and how many are picked
export type ChatsHeaderProps = {
  selectedCount: number | null; // null: not selecting
  onStartSelect: () => void;
  onCancelSelect: () => void;
};

// select mode's bar, above the tabs
export type ChatSelectionBarProps = {
  count: number;
  allSelected: boolean;
  onToggleAll: () => void; // Select all / Deselect all
  onDelete: () => void; // asks first (the dialog is Sidebar's)
};
