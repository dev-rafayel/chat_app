'use client';

import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import * as chat from '@/lib/stores/chat';
import { useChatStore } from '@/lib/stores/chat';
import { useConversationsStore } from '@/lib/stores/conversations';
import { unreadChatsCount } from '@/lib/conversations/chatList';
import { useNotificationsStore } from '@/lib/stores/notifications';
import {
  changeTab,
  openItem,
  openNewGroup,
  prefetchItem,
  setNewChatOpen,
  setNewGroupOpen,
  useNavigation,
} from '@/lib/stores/navigation';
import { favorites } from '@/lib/stores/people';
import { matchesSearch } from '@/lib/users';
import type { SidebarProps, ChatFilter } from './types';
import { EMPTY_CHATS_TEXT } from '@/constants';
import { ActivityPanel } from '../activity/ActivityPanel';
import { ChatSearch } from './ChatSearch';
import { ConversationList } from './ConversationList';
import { NewChatPanel } from './NewChatPanel';
import { NewGroupPanel } from '../groups/NewGroupPanel';
import { NotificationBanner } from './NotificationBanner';
import { SettingsPanel } from '../settings/SettingsPanel';
import { SidebarHeader } from './SidebarHeader';
import { SidebarTabs } from './SidebarTabs';
import { ChatFilters } from './ChatFilters';

// The left column: header, the current tab's panel, and the tab bar.
// The search text lives here (nothing else uses it); what the page also
// needs comes in as props; what's open comes from the stores (lib/stores).
export function Sidebar({
  user,
  onLogout,
  favoritesCount,
  contacts,
}: SidebarProps) {
  const { tab, newChatOpen, newGroupOpen } = useNavigation(
    useShallow((s) => s),
  );
  const favoriteIds = favorites.useIds();
  const { items, loading, error, people } = useConversationsStore(
    useShallow((s) => ({ ...s, loading: s.items === null && !s.error })),
  );
  const { active, openError } = useChatStore(useShallow((s) => s));
  const unreadActivity = useNotificationsStore((s) => s.unreadCount);
  // the chat search text: filters the loaded chat list, nothing is fetched
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  // the All · Unread · Favorites chips (like the search text, only used here)
  const [filter, setFilter] = useState<ChatFilter>('all');
  // chip first, then the search text. A direct chat whose user didn't load
  // can't match a name or be a favorite: hidden then. Groups match by
  // title, and aren't favorites (a favorite is a person).
  const shownItems =
    items?.filter(({ conversation, user }) => {
      // read = gone, even the open chat (it stays open on the right).
      // Before the group check: groups can be unread too.
      if (filter === 'unread' && conversation.unreadCount === 0) return false;
      if (conversation.type === 'group') {
        if (filter === 'favorites') return false;
        return !searching || matchesTitle(conversation.title, query);
      }
      if (filter === 'favorites' && !(user && favoriteIds.has(user.id)))
        return false;
      if (searching && !(user && matchesSearch(user, query))) return false;
      return true;
    }) ?? null;

  // w-96 (384 px): minus p-3 on each side, a chat row is 360 px wide
  return (
    <aside className="flex w-96 shrink-0 flex-col border-r border-zinc-200 bg-white">
      <SidebarHeader user={user} onLogout={onLogout} />
      {tab === 'settings' ? (
        <SettingsPanel user={user} favoritesCount={favoritesCount} />
      ) : tab === 'activity' ? (
        <div className="flex-1 overflow-y-auto p-3">
          <ActivityPanel />
        </div>
      ) : newGroupOpen ? (
        <div className="flex-1 overflow-y-auto p-3">
          <NewGroupPanel
            contacts={contacts}
            onCreated={(conversation) => {
              setNewGroupOpen(false);
              openNewGroup(conversation);
            }}
            // ← goes back to New chat, where "New group" was opened
            onClose={() => setNewChatOpen(true)}
          />
        </div>
      ) : newChatOpen ? (
        <div className="flex-1 overflow-y-auto p-3">
          <NewChatPanel
            myId={user.id}
            onSelect={(found) => {
              setNewChatOpen(false);
              void chat.selectUser(found);
            }}
            onNewGroup={() => setNewGroupOpen(true)}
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
          {/* the full list keeps live-updating (the conversations store) even
              while a search shows only part of it */}
          <div className="mt-3">
            <ConversationList
              items={shownItems}
              loading={loading}
              error={error}
              people={people}
              activeId={active?.conversation?.id}
              // a search beats the chip: it's the last thing typed
              emptyText={EMPTY_CHATS_TEXT[searching ? 'search' : filter]}
              onSelect={openItem}
              onPrefetch={prefetchItem}
              myId={user.id}
            />
          </div>
        </div>
      )}
      <SidebarTabs
        active={tab}
        onChange={changeTab}
        counts={{ chats: unreadChatsCount(items), activity: unreadActivity }}
      />
    </aside>
  );
}

// a group's title against the chat search text (case-insensitive)
function matchesTitle(title: string, query: string) {
  return title.toLowerCase().includes(query.trim().toLowerCase());
}
