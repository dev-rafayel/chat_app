import type { AVATAR_SIZE_CLASSES } from '@/constants';
import type {
  ConversationItem,
  GroupConversation,
  Profile,
  SearchUser,
  UiMessage,
  User,
} from '@/lib/types';
import type {
  NotificationSettings,
  AppNotification,
  PinnedMessage,
  ReplyPreview,
} from '@chat/shared';
import type { Mentionable } from '@/lib/mentions';

export type ChatSearchProps = {
  query: string;
  onQueryChange: (q: string) => void;
  onNewChat: () => void; // the contact+ button: opens the "New chat" panel
};

export type NewGroupPanelProps = {
  // the people you have direct chats with: the ones you can add
  contacts: SearchUser[];
  onCreated: (conversation: GroupConversation) => void; // open it
  onClose: () => void; // ← back to the chat list
};

export type NewChatPanelProps = {
  myId: string; // your own number finds you: shown as "That's you"
  onSelect: (user: SearchUser) => void; // open the chat with them
  onNewGroup: () => void; // the "New group" row: opens that panel instead
  onClose: () => void; // ← back to the chat list
};

export type MessageComposerProps = {
  onSend: (body: string) => void;
  onTyping?: () => void;
  editing?: { id: string; body: string } | null;
  onEdit?: (id: string, body: string) => void;
  onCancelEdit?: () => void;
  // the message being answered: a bar above the input. ✕ / Escape cancel
  replyingTo?: { id: string; name: string; body: string } | null;
  onCancelReply?: () => void;
  // groups: who @ can suggest (the members, not you). Missing: no @ list
  mentionable?: Mentionable[];
  disabled?: boolean;
};

export type MessageListProps = {
  messages: UiMessage[];
  myId: string;
  onRetry: (clientMsgId: string) => void;
  hasOlder: boolean; // more history above the oldest message shown
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onStartEdit: (message: { id: string; body: string }) => void;
  editingId?: string; // the message being edited, highlighted
  onDelete: (messageId: string) => void;
  // scroll to this message and flash it (opened from Activity / a pop-up);
  // older pages are loaded until it's found
  focusId?: string | null;
  onFocused?: () => void; // found (or not there at all): clear focusId
  highlight?: string; // searching in this chat: the text to mark
  onReact: (message: UiMessage, emoji: string) => void;
  onReply: (message: UiMessage) => void; // "Reply" was pressed on it
  pinnedIds: ReadonlySet<string>; // pinned messages: "Unpin" instead of "Pin"
  onPin: (messageId: string) => void;
  onUnpin: (messageId: string) => void;
  // a quote was clicked: scroll to the message it quotes
  onOpenQuote: (messageId: string) => void;
  // anyone's name, for quotes ("You" for me): in direct chats too
  personName: (userId: string) => string;
  // groups: anyone's username (yours too), to highlight @mentions. null =
  // not known (their @ stays plain text)
  usernameOf?: (userId: string) => string | null;
  // groups only: the name shown above someone's messages. Missing in a
  // direct chat (the header already says who it is)
  authorName?: (userId: string) => string;
  // you were removed from this group: no reacting, editing or deleting
  readOnly?: boolean;
  // the chat's messages are being fetched (just opened): a skeleton instead
  // of "No messages yet"
  loading?: boolean;
};

// a message's text, with its @mentions highlighted (see MessageList)
export type MessageTextProps = {
  body: string;
  highlight?: string; // search text to mark in it ('' / missing = none)
  mentionIds?: string[];
  myId: string;
  onDark: boolean; // my own bubble: light colors
  usernameOf?: (userId: string) => string | null;
};

// the bar under the chat header: one pinned message at a time
export type PinnedBarProps = {
  pins: PinnedMessage[]; // newest pin first; the bar shows nothing if empty
  personName: (userId: string) => string;
  onOpen: (messageId: string) => void; // scroll to it
  onUnpin?: (messageId: string) => void; // missing: read-only, no ✕
};

// the quote at the top of a reply (see MessageList)
export type QuoteProps = {
  quote: ReplyPreview;
  onMine: boolean; // inside my dark bubble: light colors
  personName: (userId: string) => string;
  onOpen: (messageId: string) => void;
};

// the badges on a bubble's bottom corner
export type ReactionChipsProps = {
  message: UiMessage;
  myId: string;
  mine: boolean; // my bubble: badges sit on its right corner, else its left
  onReact: (message: UiMessage, emoji: string) => void;
  readOnly?: boolean; // shown, but clicking them does nothing
};

// the smiley button next to a bubble, and its picker
export type ReactionPickerProps = {
  message: UiMessage;
  mine: boolean; // my bubble is on the right, so the picker opens to the left
  onReact: (message: UiMessage, emoji: string) => void;
};

// anything with a name to show: the logged-in User or a SearchUser
export type UserLabelProps = {
  user: { displayName: string | null; username: string };
};

export type SidebarHeaderProps = {
  user: { displayName: string | null; username: string };
  onLogout: () => void;
};

export type ChatHeaderProps = {
  title: string; // the person's name, or the group's title
  avatar: Omit<AvatarProps, 'size' | 'name'>; // the photo / group icon, online dot
  // under the title: typing…, online, @username, or "3 members"
  status: string;
  // direct chats only (missing in a group: no star, no Block button)
  favorite?: boolean; // filled star when true
  onToggleFavorite?: () => void;
  blocked?: boolean; // you blocked this person
  onToggleBlock?: () => void;
  // groups only: the ⓘ button that shows the group's info
  infoOpen?: boolean; // the info column is open: the button looks pressed
  onToggleInfo?: () => void;
  // a saved chat you're in: the bell (crossed out when muted). Missing for
  // a direct chat not saved yet, or a group you were removed from
  muted?: boolean;
  onToggleMute?: () => void;
  searchOpen?: boolean; // the search bar is open: 🔍 looks pressed
  onToggleSearch?: () => void;
};

// under the chat header while searching in it
export type MessageSearchBarProps = {
  query: string;
  onQueryChange: (query: string) => void;
  count: number; // matches found (at most 50)
  more: boolean; // there are older ones too: "50+"
  index: number; // the one shown: 0 = the newest
  loading: boolean;
  error: string | null;
  onOlder: () => void;
  onNewer: () => void;
  onClose: () => void;
};

// find someone by phone to put in a group (New group, Add members)
export type FindByPhoneProps = {
  id: string; // the phone input's id (unique on the page)
  // people who can't be picked, and why ("That's you", "Already in the group")
  excluded: ReadonlyMap<string, string>;
  onFound: (user: SearchUser) => void; // found and allowed: add and tick them
};

// a checklist of people for a group (New group, Add members)
export type PeoplePickerProps = {
  people: SearchUser[]; // who can be picked
  picked: ReadonlySet<string>; // their ids, checked
  onToggle: (userId: string) => void;
  max: number; // no more can be checked once this many are
  emptyText: string; // shown when `people` is empty
};

// a group's info, in a dialog over the chat
export type GroupInfoModalProps = {
  conversation: GroupConversation;
  people: ReadonlyMap<string, SearchUser>; // names of the members
  myId: string; // you're listed first, marked "You"
  // the people you could add (your direct chats); members are left out here
  contacts: SearchUser[];
  onOpenUser: (userId: string) => void; // a member was clicked
  // under a member's name: online / last seen … / @username if unknown
  statusOf: (person: SearchUser) => string;
  // admins only (conversation.adminIds has myId); all throw on failure
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onMakeAdmin: (userId: string) => Promise<void>; // one more admin
  onDismissAdmin: (userId: string) => Promise<void>; // one admin fewer
  onRename: (title: string) => Promise<void>; // admins only; throws on failure
  // admins only; throw on failure. The file is the one picked, not shrunk yet
  onChangePhoto: (file: File) => Promise<void>;
  onRemovePhoto: () => Promise<void>;
  onLeave: () => Promise<void>; // "Leave group" (after it confirms); throws on failure
  onClose: () => void; // ×, Escape, or a click outside
};

// in place of the composer while you have blocked this person
export type BlockedBarProps = {
  onUnblock: () => void;
};

// in place of the composer in a group the admin removed you from
export type RemovedBarProps = {
  onDelete: () => void; // "Delete chat": gone from your list
};

// Settings → Privacy → Blocked
export type BlockedListProps = {
  accessToken: string; // to load the names
  ids: ReadonlySet<string>; // the people you blocked
  onUnblock: (userId: string) => void;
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

export type WelcomeNameProps = {
  username: string;
  onClosed: () => void; // the card finished its leave animation
};

// the Settings tab in the sidebar: one row that opens your profile
// what the Settings tab has open on the right (null = nothing)
export type SettingsView =
  'profile' | 'favorites' | 'privacy' | 'notifications' | 'account';

// Settings → Notifications, on the right side
export type NotificationsPanelProps = {
  settings: NotificationSettings | null; // the account's; null = loading
  error: string | null; // loading or saving failed
  onChange: (key: keyof NotificationSettings, value: boolean) => void;
  mutedChats: { id: string; name: string }[]; // "Muted chats" lists them
  onUnmute: (conversationId: string) => void;
  onClose: () => void; // the × button
};

// one switch in a settings list
export type SettingRowProps = {
  label: string;
  hint?: string; // a smaller line under the label
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
};

// Settings → Account, on the right side
export type AccountPanelProps = {
  accessToken: string; // username / phone, and Change password
  onLogout: () => void; // the Log out button
  onClose: () => void; // the × button
};

// Settings → Account: the rows you can change
export type AccountField = 'username' | 'phone';

export type AccountDetailsProps = {
  accessToken: string;
};

// Settings → Account → Phone: new number, then the texted code
export type PhoneChangeFormProps = {
  accessToken: string;
  currentPhone: string | null; // the field starts with it
  onChanged: (profile: Profile) => void; // the code was right: number saved
  onCancel: () => void;
};

export type AccountRowProps = {
  label: string;
  value: string;
  disabled: boolean; // until the profile has loaded
  onClick: () => void; // opens its form
};

// Settings → Account → Delete account
export type DeleteAccountFormProps = {
  accessToken: string;
  onDeleted: () => void; // deleted: log out here
  onCancel: () => void;
};

// Settings → Account → Change password
export type ChangePasswordFormProps = {
  accessToken: string;
  onDone: () => void; // saved
  onCancel: () => void;
};

// Settings → Privacy, on the right side
export type PrivacyPanelProps = {
  accessToken: string; // to load and save your settings (/auth/me)
  blockedIds: ReadonlySet<string>;
  onUnblock: (userId: string) => void;
  onClose: () => void; // the × button
};

export type ToggleProps = {
  checked: boolean;
  disabled?: boolean; // e.g. while saving
  onChange: (checked: boolean) => void;
  label: string; // for screen readers (the switch has no text of its own)
};

export type SettingsPanelProps = {
  user: User;
  open: SettingsView | null; // that row is highlighted
  onOpen: (view: SettingsView) => void;
  favoritesCount: number; // shown on the Favorites row
};

// your favorites, on the right side
export type FavoritesPanelProps = {
  people: SearchUser[]; // favorites that are in your chat list
  onOpenChat: (user: SearchUser) => void; // a row was clicked
  onRemove: (userId: string) => void;
  onClose: () => void; // the × button
};

// your profile on the right side
export type ProfilePanelProps = {
  user: User; // the logged-in user: avatar and name are shown at once
  accessToken: string; // to load the rest of your profile (GET /auth/me)
  onClose: () => void; // the × button
  onLogout: () => void; // the Log out button
};

export type AvatarProps = {
  name: string; // its first letter is shown when there's no photo
  size: keyof typeof AVATAR_SIZE_CLASSES; // 'sm' | 'md' | 'lg'
  src?: string | null; // the photo (/auth/avatars/...); null = no photo
  group?: boolean; // a group: the group icon instead of a letter
  online?: boolean; // the green dot on the bottom-right
};

// the top bar of a panel on the right: a title and ×
export type PanelHeaderProps = {
  title: string;
  onClose: () => void;
};

// avatar + name + @username (your row in Settings, a row in Favorites)
export type PersonInfoProps = {
  user: {
    displayName: string | null;
    username: string;
    avatarUrl?: string | null;
  };
  subtitle?: string; // under the name; @username if not given
};

export type StarIconProps = {
  filled: boolean; // filled star = a favorite
};

export type ProfileRowProps = {
  label: string;
  value: string;
};

// the chips above the chat list: which chats to show
export type ChatFilter = 'all' | 'unread' | 'favorites';

export type ChatFiltersProps = {
  active: ChatFilter;
  onChange: (filter: ChatFilter) => void;
};

// what the sidebar shows: the chat list, notifications, or settings
export type SidebarTab = 'chats' | 'activity' | 'settings';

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

export type ActivityPanelProps = {
  items: AppNotification[] | null; // null = still loading
  freshIds: ReadonlySet<string>; // unread when Activity was opened: highlighted
  hasMore: boolean; // there's a nextCursor: show "Load more"
  onLoadMore: () => Promise<void>;
  // who did it, if we know them (from the chat list); null = unknown
  actorOf: (actorId: string) => SearchUser | null;
  onOpen: (notification: AppNotification) => void; // a row was clicked
};

export type Result =
  | { kind: 'found'; user: SearchUser }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };
