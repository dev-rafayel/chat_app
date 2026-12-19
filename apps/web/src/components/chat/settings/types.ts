// Types used only by the settings components
import type { Profile, SearchUser, User } from '@/lib/types';
import type { NotificationSettings } from '@chat/shared';
import type { SettingsView } from '../types';
import type { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';

// Settings → Privacy → Blocked
export type BlockedListProps = {
  accessToken: string; // to load the names
  ids: ReadonlySet<string>; // the people you blocked
  onUnblock: (userId: string) => void;
};

export type WelcomeNameProps = {
  username: string;
  onClosed: () => void; // the card finished its leave animation
};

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

// the top bar of a panel on the right: a title and ×
export type PanelHeaderProps = {
  title: string;
  onClose: () => void;
};

export type ProfileRowProps = {
  label: string;
  value: string;
};

// the right side while a Settings row is open: one of its panels
export type SettingsContentProps = {
  view: SettingsView;
  user: User;
  accessToken: string;
  onLogout: () => void;
  onClose: () => void; // × in any panel
  favoritePeople: SearchUser[];
  onOpenFavorite: (person: SearchUser) => void; // opens the chat with them
  onRemoveFavorite: (userId: string) => void;
  notificationSettings: Pick<
    ReturnType<typeof useNotificationSettings>,
    'settings' | 'error' | 'change'
  >;
  mutedChats: { id: string; name: string }[];
  onUnmute: (conversationId: string) => void;
  blockedIds: ReadonlySet<string>;
  onUnblock: (userId: string) => void;
};
