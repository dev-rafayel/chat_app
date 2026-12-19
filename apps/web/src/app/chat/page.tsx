'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useShallow } from 'zustand/react/shallow';
import { ChatPageSkeleton } from '@/components/chat/ChatPageSkeleton';
import { Sidebar } from '@/components/chat/sidebar/Sidebar';
import { OpenChat } from '@/components/chat/conversation/OpenChat';
import { chatHeaderProps } from '@/components/chat/conversation/chatHeaderProps';
import { SettingsContent } from '@/components/chat/settings/SettingsContent';
import { WelcomeName } from '@/components/chat/settings/WelcomeName';
import { GroupInfoModal } from '@/components/chat/groups/GroupInfoModal';
import { useRequireAuth } from '@/lib/hooks/auth/useRequireAuth';
import { useMarkRead } from '@/lib/hooks/conversation/useMarkRead';
import { useMessageSearch } from '@/lib/hooks/conversation/useMessageSearch';
import { useMissingNames } from '@/lib/hooks/conversation/useMissingNames';
import { usePins } from '@/lib/hooks/conversation/usePins';
import { useNotifications } from '@/lib/hooks/activity/useNotifications';
import { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';
import { useWelcomeScreen } from '@/lib/hooks/settings/useWelcomeScreen';
import { useChatPeople } from '@/lib/hooks/people/useChatPeople';
import { useLiveEvents } from '@/lib/hooks/realtime/useLiveEvents';
import { useVisible } from '@/lib/hooks/common/useVisible';
import { groupActions } from '@/lib/conversations/groupActions';
import { resetChat, useChatStore } from '@/lib/stores/chat';
import {
  loadPeople,
  onRead,
  refreshConversations,
  resetConversations,
  useConversationsStore,
} from '@/lib/stores/conversations';
import {
  focus,
  openNotification,
  resetNavigation,
  setInfoFor,
  setTab,
  useNavigation,
  useRightPanel,
} from '@/lib/stores/navigation';
import { blocks, favorites } from '@/lib/stores/people';
import { resetPresence, usePresence } from '@/lib/stores/presence';
import { notifyTyping, resetTyping, useTypingIn } from '@/lib/stores/typing';
import {
  contactsOf,
  favoritePeopleOf,
  findListed,
  unreadChatsCount,
} from '@/lib/conversations/chatList';
import { userPagePath } from '@/constants';

// The chat app: the sidebar on the left, on the right the open chat (or a
// Settings panel), and the group info dialog. The shared state lives in
// stores (lib/stores) that the pieces read themselves; this page keeps
// what's worked out from several of them, and the hooks still tied to it
export default function ChatPage() {
  const { user, accessToken, loading, logout } = useRequireAuth();
  const myId = user?.id;
  const router = useRouter();
  const welcome = useWelcomeScreen(user);
  useStoresForLogin(accessToken);

  // ---- data
  const { active, messages } = useChatStore(useShallow((s) => s));
  const isGroup = active?.type === 'group';
  const { items, people } = useConversationsStore(useShallow((s) => s));
  const favoriteIds = favorites.useIds();
  const blockedIds = blocks.useIds();
  const presence = usePresence();
  const notifications = useNotifications(accessToken);
  // Settings → Notifications: the account's switches (the device's are in
  // lib/notifications/deviceSettings)
  const notificationSettings = useNotificationSettings(accessToken);
  const openId = active?.conversation?.id;
  const typingIn = useTypingIn(openId); // ids of who is typing there
  const pins = usePins(accessToken, openId); // the open chat's pinned bar

  // the open chat as the list has it now (members change when the list
  // reloads); for a group, the copy from when it was opened until then
  const listed = findListed(items, openId);
  const openGroup = isGroup
    ? listed?.type === 'group'
      ? listed
      : active.conversation
    : null;

  // ---- who is who, and what's open
  const who = useChatPeople({
    me: user,
    people,
    active,
    openGroup,
    isOnline: presence.isOnline,
    lastSeen: presence.lastSeen,
  });
  const rightPanel = useRightPanel();
  const infoFor = useNavigation((s) => s.infoFor);
  const groupInfo =
    openGroup && openGroup.id === infoFor && !rightPanel ? openGroup : null;
  // 🔍 in the header: each match found scrolls there like a notification
  const search = useMessageSearch(accessToken, openId, focus);

  // ---- the open chat is read when it's on screen
  const visible = useVisible();
  const chatOnScreen = visible && !rightPanel;
  useMarkRead(
    accessToken,
    openId,
    messages.findLast((m) => m.id)?.id,
    chatOnScreen,
    onRead,
  );
  useMissingNames(isGroup, messages, people, loadPeople);

  // ---- live events
  const { sendEvent } = useLiveEvents({
    accessToken,
    myId,
    chatOnScreen,
    visible,
    pins,
    notifications,
    notificationSettings,
    watchIds: [
      ...(active?.type === 'direct' ? [active.user.id] : []),
      // the open group info: online / last seen under each member
      ...(groupInfo?.memberIds ?? []),
    ],
  });

  const header = chatHeaderProps({
    active,
    openGroup,
    listed,
    typingNames: typingIn.map(who.nameById),
    isOnline: presence.isOnline,
    lastSeen: presence.lastSeen,
    favoriteIds,
    blockedIds,
    search,
    infoOpen: groupInfo !== null,
    onToggleInfo: () => setInfoFor(groupInfo ? null : (openGroup?.id ?? null)),
  });

  const favoritePeople = favoritePeopleOf(items, favoriteIds);
  const contacts = contactsOf(items, blockedIds);

  if (loading) return <ChatPageSkeleton />;
  if (!user || !accessToken) return null;

  return (
    <div className="flex h-screen">
      {welcome.open && (
        <WelcomeName username={user.username} onClosed={welcome.close} />
      )}
      <Sidebar
        user={user}
        onLogout={logout}
        // opening Activity (tab or bell) marks what it shows as read, like Slack
        onTabChange={(tab) => {
          setTab(tab);
          if (tab === 'activity') void notifications.open();
        }}
        counts={{
          chats: unreadChatsCount(items),
          activity: notifications.unreadCount,
        }}
        favoritesCount={favoritePeople.length}
        activity={{
          items: notifications.items,
          freshIds: notifications.freshIds,
          hasMore: notifications.nextCursor !== null,
          onLoadMore: notifications.loadMore,
          actorOf: who.actorOf,
          onOpen: openNotification,
        }}
        contacts={contacts}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {rightPanel ? (
          <SettingsContent
            view={rightPanel}
            user={user}
            accessToken={accessToken}
            onLogout={logout}
            favoritePeople={favoritePeople}
            notificationSettings={notificationSettings}
          />
        ) : active && header ? (
          <OpenChat
            myId={user.id}
            conversationId={openId}
            header={header}
            search={search}
            pins={pins}
            personName={who.personName}
            usernameOf={isGroup ? who.usernameOf : undefined}
            authorName={isGroup ? who.nameById : undefined}
            mentionable={who.mentionable}
            mentionsIn={who.mentionsIn}
            removed={!!openGroup?.removed}
            // a direct chat with someone you blocked: "You blocked …"
            // instead of the composer (groups aren't affected by blocks)
            blockedUserId={
              active.type === 'direct' && blockedIds.has(active.user.id)
                ? active.user.id
                : null
            }
            // a direct chat not saved yet has no id: no "typing" until its
            // first message creates it
            onTyping={() => openId && notifyTyping(openId, sendEvent)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
            Select a chat or search for someone
          </div>
        )}
      </main>

      {groupInfo && (
        <GroupInfoModal
          conversation={groupInfo}
          people={people}
          myId={user.id}
          contacts={contacts}
          onOpenUser={(userId) => router.push(userPagePath(userId))}
          statusOf={who.statusOf}
          {...groupActions(groupInfo.id)}
          onClose={() => setInfoFor(null)}
        />
      )}
    </div>
  );
}

// The stores outlive the page: load this login's data (a new token after
// a refresh loads it again, harmless), and empty everything when the page
// goes away (logout), so the next login starts clean
function useStoresForLogin(accessToken: string | null) {
  useEffect(() => {
    if (!accessToken) return;
    void refreshConversations();
    void favorites.load(accessToken);
    void blocks.load(accessToken);
  }, [accessToken]);
  useEffect(
    () => () => {
      resetChat();
      resetConversations();
      resetNavigation();
      resetPresence();
      resetTyping();
      favorites.reset();
      blocks.reset();
    },
    [],
  );
}
