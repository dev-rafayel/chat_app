import { useShallow } from 'zustand/react/shallow';
import {
  changeNotificationSetting,
  useNotificationSettingsStore,
} from '@/lib/stores/notificationSettings';
import { mutedChatsOf } from '@/lib/conversations/chatList';
import { setMuted, useConversationsStore } from '@/lib/stores/conversations';
import { openFavorite, setSettingsView } from '@/lib/stores/navigation';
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
  favoritePeople,
}: SettingsContentProps) {
  const items = useConversationsStore((s) => s.items);
  const notificationSettings = useNotificationSettingsStore(
    useShallow((s) => s),
  );
  const onClose = () => setSettingsView(null);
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
          onOpenChat={openFavorite}
          onClose={onClose}
        />
      );
    case 'notifications':
      return (
        <NotificationsPanel
          settings={notificationSettings.settings}
          error={notificationSettings.error}
          onChange={(key, value) => void changeNotificationSetting(key, value)}
          mutedChats={mutedChatsOf(items)}
          onUnmute={(id) => void setMuted(id, false)}
          onClose={onClose}
        />
      );
    case 'privacy':
      return <PrivacyPanel accessToken={accessToken} onClose={onClose} />;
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
