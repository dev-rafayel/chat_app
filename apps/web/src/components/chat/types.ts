import type { AVATAR_SIZE_CLASSES } from '@/constants';
import type { SearchUser } from '@/lib/types';
import type { AppNotification } from '@chat/shared';

// the Settings tab in the sidebar: one row that opens your profile
// what the Settings tab has open on the right (null = nothing)
export type SettingsView =
  'profile' | 'favorites' | 'privacy' | 'notifications' | 'account';

export type AvatarProps = {
  name: string; // its first letter is shown when there's no photo
  size: keyof typeof AVATAR_SIZE_CLASSES; // 'sm' | 'md' | 'lg'
  src?: string | null; // the photo (/auth/avatars/...); null = no photo
  group?: boolean; // a group: the group icon instead of a letter
  online?: boolean; // the green dot on the bottom-right
};

// what the sidebar shows: the chat list, notifications, or settings
export type SidebarTab = 'chats' | 'activity' | 'settings';

export type ActivityPanelProps = {
  items: AppNotification[] | null; // null = still loading
  freshIds: ReadonlySet<string>; // unread when Activity was opened: highlighted
  hasMore: boolean; // there's a nextCursor: show "Load more"
  onLoadMore: () => Promise<void>;
  // who did it, if we know them (from the chat list); null = unknown
  actorOf: (actorId: string) => SearchUser | null;
  onOpen: (notification: AppNotification) => void; // a row was clicked
};
