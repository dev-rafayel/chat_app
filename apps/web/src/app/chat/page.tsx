'use client';

import type {
  ChatFilter,
  SettingsView,
  SidebarTab,
} from '@/components/chat/types';
import { FavoritesPanel } from '@/components/chat/FavoritesPanel';
import { ChatFilters } from '@/components/chat/ChatFilters';
import { useFavorites } from '@/lib/hooks/useFavorites';
import type { AppNotification } from '@chat/shared';
import { useState, useEffect } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { SidebarHeader } from '@/components/chat/SidebarHeader';
import { ChatSearch } from '@/components/chat/ChatSearch';
import { NewChatPanel } from '@/components/chat/NewChatPanel';
import { matchesSearch, nameOf } from '@/lib/users';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageList } from '@/components/chat/MessageList';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useChat } from '@/lib/hooks/useChat';
import { useChatSocket } from '@/lib/hooks/useChatSockets';
import { useConversations } from '@/lib/hooks/useConversations';
import { ConversationList } from '@/components/chat/ConversationList';
import { useTyping } from '@/lib/hooks/useTyping';
import { usePresence } from '@/lib/hooks/usePresence';
import { useVisible } from '@/lib/hooks/useVisible';
import { useMarkRead } from '@/lib/hooks/useMarkRead';
import { logger } from '@/lib/logger';
import { WelcomeName } from '@/components/chat/WelcomeName';
import { SidebarTabs } from '@/components/chat/SidebarTabs';
import { NotificationBanner } from '@/components/chat/NotificationBanner';
import { SettingsPanel } from '@/components/chat/SettingsPanel';
import { ProfilePanel } from '@/components/chat/ProfilePanel';
import { ActivityPanel } from '@/components/chat/ActivityPanel';
import { showPopup } from '@/lib/systemNotification';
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

  // the chat search text: filters the loaded chat list, nothing is fetched
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SidebarTab>('chats');
  // the "New chat" panel (find by phone) replaces the chat list while open
  const [newChatOpen, setNewChatOpen] = useState(false);
  // your profile or favorites on the right (opened from the Settings tab)
  const [settingsView, setSettingsView] = useState<SettingsView | null>(null);
  // the All · Favorites chips
  const [filter, setFilter] = useState<ChatFilter>('all');
  const favorites = useFavorites(accessToken);
  const searching = query.trim() !== '';
  // chip first, then the search text. A chat whose user didn't load can't
  // match a name or be a favorite: hidden then.
  const shownItems =
    conversations.items?.filter((i) => {
      if (filter === 'favorites' && !(i.user && favorites.ids.has(i.user.id)))
        return false;
      if (searching && !(i.user && matchesSearch(i.user, query))) return false;
      return true;
    }) ?? null;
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
  const { isOnline, onPresence, reset } = usePresence();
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

  const { sendEvent, connected } = useChatSocket(accessToken, (e) => {
    // debug: every live event (typing is skipped: one every few seconds)
    if (e.type !== 'typing') logger.debug('socket event', { type: e.type });

    if (e.type === 'message.new') {
      receive(e.message);

      const lookingAtIt =
        chatOnScreen && e.message.conversationId === active?.conversation?.id;
      onMessage(e.message, e.message.authorId !== user?.id && !lookingAtIt);
      typing.clear(e.message.authorId);
    }

    if (e.type === 'typing') {
      typing.onTyping(e.fromUserId);
    }

    if (e.type === 'message.updated') {
      applyEdit(e.message);
      onMessageUpdated(e.message);
    }

    if (e.type === 'message.deleted') {
      handleDeleted(e.messageId);
      onMessageDeleted(e.conversationId, e.messageId);
    }

    if (e.type === 'presence') {
      onPresence(e.userId, e.online);
    }

    if (e.type === 'conversation.read') {
      onRead(e.conversationId, e.messageId);
    }

    if (e.type === 'notification.read') {
      notifications.onReadElsewhere(e.upTo, e.unreadCount);
    }

    if (e.type === 'notification.chat_read') {
      notifications.onChatRead(
        e.conversationId,
        e.upToMessageId,
        e.unreadCount,
      );
    }

    if (e.type === 'notification.removed') {
      notifications.onRemoved(e.notificationId, e.wasUnread);
    }

    if (e.type === 'notification.new') {
      // the bell always counts it; the pop-up only when you're not looking
      notifications.onNew(e.notification);
      if (visible && document.hasFocus()) return;

      const n = e.notification;
      const actor = actorOf(n.actorId);
      showPopup({
        title: actor ? nameOf(actor) : 'New message',
        body: n.preview,
        tag: n.id,
        onClick: () => openNotification(n),
      });
    }

    if (e.type === 'message.reactions') {
      if (e.conversationId === active?.conversation?.id) {
        applyReactions(e.messageId, e.reactions);
      }
      return;
    }
  });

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
      <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <SidebarHeader user={user} onLogout={logout} />
        {tab === 'settings' ? (
          <SettingsPanel
            user={user}
            open={settingsView}
            onOpen={setSettingsView}
            favoritesCount={favoritePeople.length}
          />
        ) : tab === 'activity' ? (
          <div className="flex-1 overflow-y-auto p-3">
            <ActivityPanel
              items={notifications.items}
              freshIds={notifications.freshIds}
              hasMore={notifications.nextCursor !== null}
              onLoadMore={notifications.loadMore}
              actorOf={actorOf}
              onOpen={openNotification}
            />
          </div>
        ) : newChatOpen ? (
          <div className="flex-1 overflow-y-auto p-3">
            <NewChatPanel
              myId={user.id}
              onSelect={(found) => {
                setNewChatOpen(false);
                selectUser(found);
              }}
              onClose={() => setNewChatOpen(false)}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-3">
            <NotificationBanner />
            <ChatSearch
              query={query}
              onQueryChange={setQuery}
              onNewChat={() => setNewChatOpen(true)}
            />
            <ChatFilters active={filter} onChange={setFilter} />
            {openError && (
              <p className="mt-2 px-1 text-sm text-red-600">{openError}</p>
            )}
            {/* the full list keeps live-updating (useConversations) even
                while a search shows only part of it */}
            <div className="mt-3">
              <ConversationList
                {...conversations}
                items={shownItems}
                filtered={searching || filter !== 'all'}
                activeId={active?.conversation?.id}
                onSelect={selectUser}
                isOnline={isOnline}
              />
            </div>
          </div>
        )}
        <SidebarTabs
          active={tab}
          onChange={changeTab}
          counts={{
            chats: unreadChats,
            activity: notifications.unreadCount,
          }}
        />
      </aside>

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
        ) : active ? (
          <>
            <ChatHeader
              user={active.user}
              typing={typing.isTyping(active.user.id)}
              online={isOnline(active.user.id)}
              favorite={favorites.ids.has(active.user.id)}
              onToggleFavorite={() => favorites.toggle(active.user.id)}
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
