import type { ConversationItem, SearchUser, UiMessage } from '@/lib/types';

export type UserSearchProps = {
  query: string;
  onQueryChange: (q: string) => void;
  onSelect: (user: SearchUser) => void;
};

export type MessageComposerProps = {
  onSend: (body: string) => void;
  onTyping?: () => void;
  editing?: { id: string; body: string } | null;
  onEdit?: (id: string, body: string) => void;
  onCancelEdit?: () => void;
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
  user: { displayName: string | null; username: string };
  typing?: boolean;
  online?: boolean;
};

export type ConversationListProps = {
  items: ConversationItem[] | null;
  loading: boolean;
  error: string | null;
  activeId?: string; // the open conversation, highlighted; none when no chat is open
  onSelect: (user: SearchUser) => void;
  isOnline: (userId: string) => boolean; // green dot next to the name
};


export type WelcomeNameProps = {
  username: string;
  onClosed: () => void; // the card finished its leave animation
};
