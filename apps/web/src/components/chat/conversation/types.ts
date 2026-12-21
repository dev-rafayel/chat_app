// Types used only by the conversation components
import type { GroupConversation, UiMessage } from '@/lib/types';
import type { ActiveChat } from '@/lib/stores/types';
import type { useMessageSearch } from '@/lib/hooks/conversation/useMessageSearch';
import type { DeleteScope, PinnedMessage, ReplyPreview } from '@chat/shared';
import type { AvatarProps } from '../types';
import type { Mentionable } from '@/lib/types';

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
  // the first page failed: LoadFailed with Try again instead of the list
  failed?: boolean;
  onRetryLoad?: () => void;
  myId: string;
  onRetry: (clientMsgId: string) => void;
  hasOlder: boolean; // more history above the oldest message shown
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onStartEdit: (message: { id: string; body: string }) => void;
  editingId?: string; // the message being edited, highlighted
  // "Delete for everyone" (my messages) or "Delete for me" (any)
  onDelete: (messageId: string, scope: DeleteScope) => void;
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
  // direct chats: the other person's name ("Delete for me and Alex")
  partnerName?: string;
  // select mode: the selected messages' ids (undefined: not selecting)
  selectedIds?: ReadonlySet<string>;
  onStartSelect: (message: UiMessage) => void; // "Select" in its menu
  onToggleSelect: (message: UiMessage) => void; // a click in select mode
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
  onMine: boolean; // inside my accent-colored bubble: light colors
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
// the menu a right-click (or Enter / long-press) on a message opens
export type MessageMenuProps = {
  message: UiMessage;
  myId: string; // my own reactions are marked in the quick row
  x: number; // where it opens (px from the window's left / top)
  y: number;
  pinned: boolean; // Unpin instead of Pin
  canChange: boolean; // my message: Edit too
  onClose: () => void;
  onAskDelete: () => void; // Delete: opens the "for me / for everyone" dialog
  onStartSelect: () => void; // Select: select mode, this one selected
} & Pick<
  MessageListProps,
  'onReact' | 'onReply' | 'onPin' | 'onUnpin' | 'onStartEdit'
>;

// "Delete message?": my message: a checkbox "for me and Alex" / "for
// everyone" (checked = for everyone); someone else's: only for me
export type DeleteMessageDialogProps = {
  count: number; // how many (select mode: more than 1)
  mine: boolean; // all of them are mine (else: only "for me")
  partnerName?: string; // direct chats: who else it's deleted for
  onDelete: (scope: DeleteScope) => void;
  onClose: () => void;
};

export type ChatHeaderProps = {
  title: string; // the person's name, or the group's title
  avatar: Omit<AvatarProps, 'size' | 'name'>; // id (color), the photo / group icon, online dot
  // under the title: typing…, online, @username, or "3 members"
  status: string;
  // clicking the photo and name opens / closes the group info, or the
  // person's contact info
  onToggleInfo?: () => void;
  // a saved chat: 🔍, search in its messages (the only button here; the
  // rest is in the chat's menu in the list)
  searchOpen?: boolean; // the search bar is open: 🔍 looks pressed
  onToggleSearch?: () => void;
  // phones: ← back to the chat list (hidden on wider screens)
  onBack?: () => void;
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

// in place of the composer while you have blocked this person
export type BlockedBarProps = {
  userId: string; // the person you blocked (Unblock)
};

// in place of the composer in a group the admin removed you from
export type RemovedBarProps = {
  onDelete: () => void; // "Delete chat": gone from your list
};

// The skin tone bar opened by a right-click: the emoji in each tone, and
// where to show it (px, inside the panel)
export type ToneBar = { variations: string[]; left: number; top: number };

export type EmojiPickerPanelProps = {
  onPick: (emoji: string) => void; // also saved as a recent emoji
};

// what chatHeaderProps() works the header out from (the page's state)
export type ChatHeaderInput = {
  active: ActiveChat | null;
  openGroup: GroupConversation | null; // the open group, as the list has it
  typingNames: string[]; // who is typing in the open chat
  isOnline: (userId: string) => boolean;
  lastSeen: (userId: string) => string | null | undefined;
  search: { open: boolean; toggle: () => void };
  onToggleInfo: () => void;
};

// The open chat on the right: header, search bar, pinned bar, messages,
// and at the bottom the composer (or "You blocked…" / "You were removed")
export type OpenChatProps = {
  myId: string;
  conversationId: string | undefined; // undefined: a direct chat not saved yet
  header: ChatHeaderProps;
  search: ReturnType<typeof useMessageSearch>;
  personName: (userId: string) => string; // "You" for me
  // groups only (undefined in a direct chat)
  usernameOf?: (userId: string) => string | null; // to mark @mentions
  authorName?: (userId: string) => string; // the name above each bubble
  mentionable?: Mentionable[]; // who @ can suggest
  mentionsIn: (body: string) => string[] | undefined;
  removed: boolean; // a group you were removed from: read-only
  // a group where only admins can send, and you aren't one
  adminsOnly: boolean;
  blockedUserId: string | null; // a direct chat with someone you blocked
  partnerDeleted: boolean; // a direct chat whose other person deleted their account
  onTyping: () => void;
};

// one row of MessageList: the message, the one above it (a group shows the
// author's name only above the first of their messages in a row), and the
// list's props that rows use
export type MessageItemProps = Omit<
  MessageListProps,
  | 'messages'
  | 'hasOlder'
  | 'loadingOlder'
  | 'onLoadOlder'
  | 'focusId'
  | 'onFocused'
  | 'loading'
  // used by the message menu (MessageList), not the row
  | 'onReply'
  | 'onPin'
  | 'onUnpin'
  | 'pinnedIds'
  | 'onStartEdit'
  | 'onDelete'
  | 'partnerName'
  | 'selectedIds'
  | 'onStartSelect'
> & {
  message: UiMessage;
  prev: UiMessage | undefined;
  // right-click / Enter on the bubble: open the message menu at (x, y)
  onOpenMenu: (message: UiMessage, x: number, y: number) => void;
  // select mode: whether this one is selected. undefined: not selecting
  selected: boolean | undefined;
};

// select mode: instead of the message box. ✕ ends it
export type SelectionBarProps = {
  count: number;
  onCancel: () => void;
  onCopy: () => void;
  onDelete: () => void;
};

export type AdminsOnlyBarProps = {
  conversationId: string; // the group (its Mute / Unmute)
};
