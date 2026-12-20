// Types used only by the conversation components
import type { Conversation, GroupConversation, UiMessage } from '@/lib/types';
import type { ActiveChat } from '@/lib/stores/types';
import type { useMessageSearch } from '@/lib/hooks/conversation/useMessageSearch';
import type { PinnedMessage, ReplyPreview } from '@chat/shared';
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
  // a saved direct chat: the trash button ("Delete chat", only for you)
  onDeleteChat?: () => void;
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
  listed: Conversation | undefined; // the open chat as the list has it (muted)
  typingNames: string[]; // who is typing in the open chat
  isOnline: (userId: string) => boolean;
  lastSeen: (userId: string) => string | null | undefined;
  favoriteIds: ReadonlySet<string>; // the star
  blockedIds: ReadonlySet<string>; // Block / Unblock
  search: { open: boolean; toggle: () => void };
  infoOpen: boolean; // a group's info dialog is open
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
> & {
  message: UiMessage;
  prev: UiMessage | undefined;
};
