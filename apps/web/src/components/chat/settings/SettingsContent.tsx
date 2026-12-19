import { AccountPanel } from './AccountPanel';
import { FavoritesPanel } from './FavoritesPanel';
import { NotificationsPanel } from './NotificationsPanel';
import { PrivacyPanel } from './PrivacyPanel';
import { ProfilePanel } from './ProfilePanel';
import type { SettingsContentProps } from './types';

// The right side while a row of the Settings tab is open (in place of the
// chat; back on the Chats tab, the chat shows again)
export function SettingsContent({
  view,
  user,
  accessToken,
  onLogout,
  onClose,
  favoritePeople,
  onOpenFavorite,
  onRemoveFavorite,
  notificationSettings,
  mutedChats,
  onUnmute,
  blockedIds,
  onUnblock,
}: SettingsContentProps) {
  switch (view) {
    case 'profile':
      return (
        <ProfilePanel
          user={user}
          accessToken={accessToken}
          onClose={onClose}
          onLogout={onLogout}
        />
      );
    case 'favorites':
      return (
        <FavoritesPanel
          people={favoritePeople}
          onOpenChat={onOpenFavorite}
          onRemove={onRemoveFavorite}
          onClose={onClose}
        />
      );
    case 'notifications':
      return (
        <NotificationsPanel
          settings={notificationSettings.settings}
          error={notificationSettings.error}
          onChange={(key, value) =>
            void notificationSettings.change(key, value)
          }
          mutedChats={mutedChats}
          onUnmute={onUnmute}
          onClose={onClose}
        />
      );
    case 'privacy':
      return (
        <PrivacyPanel
          accessToken={accessToken}
          blockedIds={blockedIds}
          onUnblock={onUnblock}
          onClose={onClose}
        />
      );
    case 'account':
      return (
        <AccountPanel
          accessToken={accessToken}
          onLogout={onLogout}
          onClose={onClose}
        />
      );
  }
}
