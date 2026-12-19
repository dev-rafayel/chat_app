'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChatPageSkeleton } from '@/components/chat/ChatPageSkeleton';
import { Sidebar } from '@/components/chat/sidebar/Sidebar';
import { OpenChat } from '@/components/chat/conversation/OpenChat';
import { chatHeaderProps } from '@/components/chat/conversation/chatHeaderProps';
import { SettingsContent } from '@/components/chat/settings/SettingsContent';
import { WelcomeName } from '@/components/chat/settings/WelcomeName';
import { GroupInfoModal } from '@/components/chat/groups/GroupInfoModal';
import { useRequireAuth } from '@/lib/hooks/auth/useRequireAuth';
import { useChat } from '@/lib/hooks/conversation/useChat';
import { useMarkRead } from '@/lib/hooks/conversation/useMarkRead';
import { useMessageSearch } from '@/lib/hooks/conversation/useMessageSearch';
import { useMissingNames } from '@/lib/hooks/conversation/useMissingNames';
import { usePins } from '@/lib/hooks/conversation/usePins';
import { useTyping } from '@/lib/hooks/conversation/useTyping';
import { useConversations } from '@/lib/hooks/sidebar/useConversations';
import { useNotifications } from '@/lib/hooks/activity/useNotifications';
import { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';
import { useWelcomeScreen } from '@/lib/hooks/settings/useWelcomeScreen';
import { useFavorites } from '@/lib/hooks/people/useFavorites';
import { useBlocks } from '@/lib/hooks/people/useBlocks';
import { useChatPeople } from '@/lib/hooks/people/useChatPeople';
import { useChatNavigation } from '@/lib/hooks/navigation/useChatNavigation';
import { useGroupActions } from '@/lib/hooks/groups/useGroupActions';
import { usePresence } from '@/lib/hooks/realtime/usePresence';
import { useLiveEvents } from '@/lib/hooks/realtime/useLiveEvents';
import { useVisible } from '@/lib/hooks/common/useVisible';
import {
  contactsOf,
  favoritePeopleOf,
  findListed,
  mutedChatsOf,
  unreadChatsCount,
} from '@/lib/conversations/chatList';
import { userPagePath } from '@/constants';

// The chat app: the sidebar on the left, on the right the open chat (or a
// Settings panel), and the group info dialog. This page holds the state
// they share and wires the hooks together; the pieces live in
// components/chat and lib
export default function ChatPage() {
  const { user, accessToken, loading, logout } = useRequireAuth();
  const myId = user?.id;
  const router = useRouter();
  const welcome = useWelcomeScreen(user);

  // ---- data
  const chat = useChat(myId, accessToken);
  const { active } = chat;
  const isGroup = active?.type === 'group';
  const conversations = useConversations(accessToken);
  const { items, people } = conversations;
  const favorites = useFavorites(accessToken);
  const blocks = useBlocks(accessToken);
  const typing = useTyping();
  const presence = usePresence();
  const notifications = useNotifications(accessToken);
  // Settings → Notifications: the account's switches (the device's are in
  // lib/notifications/deviceSettings)
  const notificationSettings = useNotificationSettings(accessToken);
  const openId = active?.conversation?.id;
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
  const nav = useChatNavigation({
    chat,
    items,
    openId,
    actorOf: who.actorOf,
    onOpenActivity: () => void notifications.open(),
  });
  const { rightPanel } = nav;
  const groupInfo =
    openGroup && openGroup.id === nav.infoFor && !rightPanel ? openGroup : null;
  // 🔍 in the header: each match found scrolls there like a notification
  const search = useMessageSearch(accessToken, openId, nav.setFocusMessageId);
  // the message being edited. Here, not in OpenChat: a delete event must
  // end it
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(
    null,
  );

  // ---- the open chat is read when it's on screen
  const visible = useVisible();
  const chatOnScreen = visible && !rightPanel;
  useMarkRead(
    accessToken,
    openId,
    chat.messages.findLast((m) => m.id)?.id,
    chatOnScreen,
    conversations.onRead,
  );
  useMissingNames(isGroup, chat.messages, people, conversations.loadPeople);

  const groups = useGroupActions(accessToken, myId, conversations, (id) => {
    nav.setInfoFor(null);
    chat.close(id);
  });

  // ---- live events
  const { sendEvent } = useLiveEvents({
    accessToken,
    myId,
    openId,
    chatOnScreen,
    visible,
    chat,
    conversations,
    pins,
    notifications,
    notificationSettings,
    typing,
    presence,
    actorOf: who.actorOf,
    openNotification: nav.openNotification,
    // deleting the message that is being edited: leave edit mode first
    onDeleted: (messageId) => {
      if (editing?.id === messageId) setEditing(null);
      chat.applyDelete(messageId);
    },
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
    typingNames: typing.typingIn(openId).map(who.nameById),
    isOnline: presence.isOnline,
    lastSeen: presence.lastSeen,
    favorites,
    blocks,
    onSetMuted: (id, muted) => void conversations.setMuted(id, muted),
    search,
    infoOpen: groupInfo !== null,
    onToggleInfo: () =>
      nav.setInfoFor(groupInfo ? null : (openGroup?.id ?? null)),
  });

  const favoritePeople = favoritePeopleOf(items, favorites.ids);
  const contacts = contactsOf(items, blocks.ids);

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
        tab={nav.tab}
        onTabChange={nav.changeTab}
        counts={{
          chats: unreadChatsCount(items),
          activity: notifications.unreadCount,
        }}
        settingsView={nav.settingsView}
        onOpenSettings={nav.setSettingsView}
        favoriteIds={favorites.ids}
        favoritesCount={favoritePeople.length}
        activity={{
          items: notifications.items,
          freshIds: notifications.freshIds,
          hasMore: notifications.nextCursor !== null,
          onLoadMore: notifications.loadMore,
          actorOf: who.actorOf,
          onOpen: nav.openNotification,
        }}
        newChatOpen={nav.newChatOpen}
        onNewChatOpenChange={nav.setNewChatOpen}
        newGroupOpen={nav.newGroupOpen}
        onNewGroupOpenChange={nav.setNewGroupOpen}
        onGroupCreated={nav.openNewGroup}
        conversations={{
          ...conversations,
          activeId: openId,
          isOnline: presence.isOnline,
        }}
        openError={chat.openError}
        onSelectUser={chat.selectUser}
        onOpenItem={nav.openItem}
        contacts={contacts}
        onPrefetchItem={nav.prefetchItem}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {rightPanel ? (
          <SettingsContent
            view={rightPanel}
            user={user}
            accessToken={accessToken}
            onLogout={logout}
            onClose={() => nav.setSettingsView(null)}
            favoritePeople={favoritePeople}
            onOpenFavorite={nav.openFavorite}
            onRemoveFavorite={favorites.remove}
            notificationSettings={notificationSettings}
            mutedChats={mutedChatsOf(items)}
            onUnmute={(id) => void conversations.setMuted(id, false)}
            blockedIds={blocks.ids}
            onUnblock={blocks.unblock}
          />
        ) : active && header ? (
          <OpenChat
            myId={user.id}
            conversationId={openId}
            header={header}
            chat={chat}
            search={search}
            pins={pins}
            editing={editing}
            onEditingChange={setEditing}
            focusId={nav.focusMessageId}
            onFocus={nav.setFocusMessageId}
            personName={who.personName}
            usernameOf={isGroup ? who.usernameOf : undefined}
            authorName={isGroup ? who.nameById : undefined}
            mentionable={who.mentionable}
            mentionsIn={who.mentionsIn}
            removed={!!openGroup?.removed}
            onDeleteRemoved={() =>
              openGroup && void groups.deleteRemovedGroup(openGroup.id)
            }
            // a direct chat with someone you blocked: "You blocked …"
            // instead of the composer (groups aren't affected by blocks)
            blockedUserId={
              active.type === 'direct' && blocks.ids.has(active.user.id)
                ? active.user.id
                : null
            }
            onUnblock={blocks.unblock}
            // a direct chat not saved yet has no id: no "typing" until its
            // first message creates it
            onTyping={() => openId && typing.notifyTyping(openId, sendEvent)}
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
          {...groups.forGroup(groupInfo.id)}
          onClose={() => nav.setInfoFor(null)}
        />
      )}
    </div>
  );
}
