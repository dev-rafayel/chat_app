'use client';

import type { SettingsView, SidebarTab } from '@/components/chat/types';
import { FavoritesPanel } from '@/components/chat/FavoritesPanel';
import { PrivacyPanel } from '@/components/chat/PrivacyPanel';
import { useFavorites } from '@/lib/hooks/useFavorites';
import { useBlocks } from '@/lib/hooks/useBlocks';
import { BlockedBar } from '@/components/chat/BlockedBar';
import type { AppNotification } from '@chat/shared';
import { useState, useEffect } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageList } from '@/components/chat/MessageList';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useChat } from '@/lib/hooks/useChat';
import { useChatSocket } from '@/lib/hooks/useChatSockets';
import { useConversations } from '@/lib/hooks/useConversations';
import { useTyping } from '@/lib/hooks/useTyping';
import { usePresence } from '@/lib/hooks/usePresence';
import { useVisible } from '@/lib/hooks/useVisible';
import { useMarkRead } from '@/lib/hooks/useMarkRead';
import { handleChatEvent } from '@/lib/chatEvents';
import { WelcomeName } from '@/components/chat/WelcomeName';
import { Sidebar } from '@/components/chat/Sidebar';
import { ProfilePanel } from '@/components/chat/ProfilePanel';
import { useNotifications } from '@/lib/hooks/useNotifications';

export default function ChatPage() {
  const { user, accessToken, loading, logout } = useRequireAuth();

  // The welcome screen opens when the user has no display name yet. It stays
  // open after the name is saved (user.displayName is set) until its leave
  // animation ends, so it can't simply be `displayName === null`.
  // (Adjusting state while rendering when a value changes: React's pattern
  // for this, instead of an effect.)
  const needsName = !!user && user.displayName === null;
  const [welcomeOpen, setWelcomeOpen] = useState(needsName);
  const [prevNeedsName, setPrevNeedsName] = useState(needsName);
  if (needsName !== prevNeedsName) {
    setPrevNeedsName(needsName);
    if (needsName) setWelcomeOpen(true);
  }
  const {
    active,
    messages,
    openError,
    hasOlder,
    loadingOlder,
    selectUser,
    loadOlder,
    send,
    receive,
    retry,
    edit,
    applyEdit,
    remove,
    applyDelete,
    applyReactions,
    react,
  } = useChat(user?.id, accessToken);

  // the message being edited in the composer, or null (writing a new one)
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(
    null,
  );

  const {
    onMessage,
    onMessageUpdated,
    onMessageDeleted,
    onRead,
    ...conversations
  } = useConversations(accessToken);

  // deleting the message that is being edited: leave edit mode first
  function handleDeleted(messageId: string) {
    if (editing?.id === messageId) setEditing(null);
    applyDelete(messageId);
  }

  const [tab, setTab] = useState<SidebarTab>('chats');
  // the "New chat" panel (find by phone) replaces the chat list while open
  const [newChatOpen, setNewChatOpen] = useState(false);
  // your profile or favorites on the right (opened from the Settings tab)
  const [settingsView, setSettingsView] = useState<SettingsView | null>(null);
  const favorites = useFavorites(accessToken);
  const blocks = useBlocks(accessToken);
  // the people behind favorites.ids, for the Favorites panel (names come
  // from the chat list; someone not in it can't be shown)
  const favoritePeople =
    conversations.items?.flatMap((i) =>
      i.user && favorites.ids.has(i.user.id) ? [i.user] : [],
    ) ?? [];

  const visible = useVisible();
  // a settings panel replaces the chat on the right: the chat is not on screen
  const rightPanel = tab === 'settings' ? settingsView : null;
  const chatOnScreen = visible && !rightPanel;
  const newestId = messages.findLast((m) => m.id)?.id;
  useMarkRead(
    accessToken,
    active?.conversation?.id,
    newestId,
    chatOnScreen,
    onRead,
  );

  const typing = useTyping();
  const { isOnline, lastSeen, onPresence, reset } = usePresence();
  const notifications = useNotifications(accessToken);
  // the badge on the Chats tab: chats (people) with something unread,
  // counted from the full list, not the search-filtered one
  const unreadChats =
    conversations.items?.filter((i) => i.conversation.unreadCount > 0).length ??
    0;

  // the person behind a notification, if they're in the chat list
  function actorOf(actorId: string) {
    return (
      conversations.items?.find((i) => i.user?.id === actorId)?.user ?? null
    );
  }

  // opening Activity (tab or bell) marks what it shows as read, like Slack
  function changeTab(next: SidebarTab) {
    setTab(next);
    if (next === 'activity') void notifications.open();
  }

  // the message to scroll to and flash once its chat is open
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);

  // a notification was clicked (Activity row or pop-up): open that chat
  // at exactly that message
  function openNotification(n: AppNotification) {
    setTab('chats');
    setNewChatOpen(false);
    const actor = actorOf(n.actorId);
    if (!actor) return;
    setFocusMessageId(n.messageId);
    selectUser(actor);
  }

  const watchIds = [
    ...new Set([
      ...(conversations.items ?? []).map((i) => i.conversation.otherUserId),
      ...(active ? [active.user.id] : []),
    ]),
  ].slice(0, 100);
  const watchKey = watchIds.join(','); // a string: the same ids = the same key

  // every live event goes through handleChatEvent (lib/chatEvents.ts),
  // with what it needs from this page
  const { sendEvent, connected } = useChatSocket(accessToken, (e) =>
    handleChatEvent(e, {
      myId: user?.id,
      openConversationId: active?.conversation?.id,
      chatOnScreen,
      pageVisible: visible,
      chat: { receive, applyEdit, applyReactions, onDeleted: handleDeleted },
      conversations: { onMessage, onMessageUpdated, onMessageDeleted, onRead },
      typing,
      presence: { onPresence },
      notifications,
      actorOf,
      openNotification,
    }),
  );

  useEffect(() => {
    if (!connected) {
      reset(); // no socket = no reliable statuses
      return;
    }
    sendEvent({
      type: 'presence.subscribe',
      userIds: watchKey ? watchKey.split(',') : [],
    });
  }, [connected, watchKey, sendEvent, reset]);

  if (loading) return <Spinner />;
  if (!user || !accessToken) return null;

  return (
    <div className="flex h-screen">
      {welcomeOpen && (
        <WelcomeName
          username={user.username}
          onClosed={() => setWelcomeOpen(false)}
        />
      )}
      <Sidebar
        user={user}
        onLogout={logout}
        tab={tab}
        onTabChange={changeTab}
        counts={{ chats: unreadChats, activity: notifications.unreadCount }}
        settingsView={settingsView}
        onOpenSettings={setSettingsView}
        favoriteIds={favorites.ids}
        favoritesCount={favoritePeople.length}
        activity={{
          items: notifications.items,
          freshIds: notifications.freshIds,
          hasMore: notifications.nextCursor !== null,
          onLoadMore: notifications.loadMore,
          actorOf,
          onOpen: openNotification,
        }}
        newChatOpen={newChatOpen}
        onNewChatOpenChange={setNewChatOpen}
        conversations={{
          ...conversations,
          activeId: active?.conversation?.id,
          isOnline,
        }}
        openError={openError}
        onSelectUser={selectUser}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* only on the Settings tab: back on Chats, the chat shows again */}
        {rightPanel === 'profile' ? (
          <ProfilePanel
            user={user}
            accessToken={accessToken}
            onClose={() => setSettingsView(null)}
          />
        ) : rightPanel === 'favorites' ? (
          <FavoritesPanel
            people={favoritePeople}
            onOpenChat={(person) => {
              setTab('chats');
              setNewChatOpen(false); // or the sidebar shows it, not the chats
              setSettingsView(null);
              selectUser(person);
            }}
            onRemove={favorites.remove}
            onClose={() => setSettingsView(null)}
          />
        ) : rightPanel === 'privacy' ? (
          <PrivacyPanel
            accessToken={accessToken}
            blockedIds={blocks.ids}
            onUnblock={blocks.unblock}
            onClose={() => setSettingsView(null)}
          />
        ) : active ? (
          <>
            <ChatHeader
              user={active.user}
              typing={typing.isTyping(active.user.id)}
              online={isOnline(active.user.id)}
              lastSeenAt={lastSeen(active.user.id)}
              favorite={favorites.ids.has(active.user.id)}
              onToggleFavorite={() => favorites.toggle(active.user.id)}
              blocked={blocks.ids.has(active.user.id)}
              onToggleBlock={() =>
                blocks.ids.has(active.user.id)
                  ? blocks.unblock(active.user.id)
                  : blocks.block(active.user.id)
              }
            />
            <MessageList
              messages={messages}
              myId={user.id}
              onRetry={retry}
              hasOlder={hasOlder}
              loadingOlder={loadingOlder}
              onLoadOlder={loadOlder}
              onStartEdit={setEditing}
              editingId={editing?.id}
              onDelete={(id) => {
                if (editing?.id === id) setEditing(null);
                remove(id);
              }}
              focusId={focusMessageId}
              onFocused={() => setFocusMessageId(null)}
              onReact={react}
            />
            {blocks.ids.has(active.user.id) ? (
              <BlockedBar onUnblock={() => blocks.unblock(active.user.id)} />
            ) : (
              <MessageComposer
                // a new key = a fresh composer whose draft starts from the
                // edited message's text (or empty when not editing)
                key={editing?.id ?? 'new'}
                editing={editing}
                onEdit={(id, body) => {
                  setEditing(null);
                  edit(id, body);
                }}
                onCancelEdit={() => setEditing(null)}
                onSend={send}
                onTyping={() => typing.notifyTyping(active.user.id, sendEvent)}
              />
            )}
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
            Select a chat or search for someone
          </div>
        )}
      </main>
    </div>
  );
}
