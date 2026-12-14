'use client';

import { useState } from 'react';
import { matchesSearch } from '@/lib/users';
import { ActivityPanel } from './ActivityPanel';
import { ChatSearch } from './ChatSearch';
import { ConversationList } from './ConversationList';
import { NewChatPanel } from './NewChatPanel';
import { NotificationBanner } from './NotificationBanner';
import { SettingsPanel } from './SettingsPanel';
import { SidebarHeader } from './SidebarHeader';
import { SidebarTabs } from './SidebarTabs';
import type { SidebarProps } from './types';

// The left column: header, the current tab's panel, and the tab bar.
// The search text lives here (nothing else uses it); what the page also
// needs (which tab, the New chat panel, the profile) comes in as props.
export function Sidebar({
  user,
  onLogout,
  tab,
  onTabChange,
  counts,
  profileOpen,
  onOpenProfile,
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
  // a chat whose user didn't load can't match a name: hidden while searching
  const shownItems = searching
    ? (conversations.items?.filter(
        (i) => i.user && matchesSearch(i.user, query),
      ) ?? null)
    : conversations.items;

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white">
      <SidebarHeader user={user} onLogout={onLogout} />
      {tab === 'settings' ? (
        <SettingsPanel
          user={user}
          profileOpen={profileOpen}
          onOpenProfile={onOpenProfile}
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
          {openError && (
            <p className="mt-2 px-1 text-sm text-red-600">{openError}</p>
          )}
          {/* the full list keeps live-updating (useConversations) even
              while a search shows only part of it */}
          <div className="mt-3">
            <ConversationList
              {...conversations}
              items={shownItems}
              filtered={searching}
              onSelect={onSelectUser}
            />
          </div>
        </div>
      )}
      <SidebarTabs active={tab} onChange={onTabChange} counts={counts} />
    </aside>
  );
}
