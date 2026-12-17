'use client';

import { useState } from 'react';
import { matchesSearch } from '@/lib/users';
import { EMPTY_CHATS_TEXT } from '@/constants';
import { ActivityPanel } from './ActivityPanel';
import { ChatSearch } from './ChatSearch';
import { ConversationList } from './ConversationList';
import { NewChatPanel } from './NewChatPanel';
import { NotificationBanner } from './NotificationBanner';
import { SettingsPanel } from './SettingsPanel';
import { SidebarHeader } from './SidebarHeader';
import { SidebarTabs } from './SidebarTabs';
import { ChatFilters } from './ChatFilters';
import type { ChatFilter, SidebarProps } from './types';

// The left column: header, the current tab's panel, and the tab bar.
// The search text lives here (nothing else uses it); what the page also
// needs (which tab, the New chat panel, the profile) comes in as props.
export function Sidebar({
  user,
  onLogout,
  tab,
  onTabChange,
  counts,
  settingsView,
  onOpenSettings,
  favoriteIds,
  favoritesCount,
  activity,
  newChatOpen,
  onNewChatOpenChange,
  conversations,
  openError,
  onSelectUser,
}: SidebarProps) {
  // the chat search text: filters the loaded chat list, nothing is fetched
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  // the All · Unread · Favorites chips (like the search text, only used here)
  const [filter, setFilter] = useState<ChatFilter>('all');
  // chip first, then the search text. A chat whose user didn't load can't
  // match a name or be a favorite: hidden then.
  const shownItems =
    conversations.items?.filter((i) => {
      if (filter === 'favorites' && !(i.user && favoriteIds.has(i.user.id)))
        return false;
      // read = gone, even the open chat (it stays open on the right)
      if (filter === 'unread' && i.conversation.unreadCount === 0) return false;
      if (searching && !(i.user && matchesSearch(i.user, query))) return false;
      return true;
    }) ?? null;

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white">
      <SidebarHeader user={user} onLogout={onLogout} />
      {tab === 'settings' ? (
        <SettingsPanel
          user={user}
          open={settingsView}
          onOpen={onOpenSettings}
          favoritesCount={favoritesCount}
        />
      ) : tab === 'activity' ? (
        <div className="flex-1 overflow-y-auto p-3">
          <ActivityPanel {...activity} />
        </div>
      ) : newChatOpen ? (
        <div className="flex-1 overflow-y-auto p-3">
          <NewChatPanel
            myId={user.id}
            onSelect={(found) => {
              onNewChatOpenChange(false);
              onSelectUser(found);
            }}
            onClose={() => onNewChatOpenChange(false)}
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3">
          <NotificationBanner />
          <ChatSearch
            query={query}
            onQueryChange={setQuery}
            onNewChat={() => onNewChatOpenChange(true)}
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
              // a search beats the chip: it's the last thing typed
              emptyText={EMPTY_CHATS_TEXT[searching ? 'search' : filter]}
              onSelect={onSelectUser}
            />
          </div>
        </div>
      )}
      <SidebarTabs active={tab} onChange={onTabChange} counts={counts} />
    </aside>
  );
}
