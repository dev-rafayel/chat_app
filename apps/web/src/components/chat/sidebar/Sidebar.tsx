'use client';

import { useEffect, useState } from 'react';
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
import type { ConversationItem } from '@/lib/types';
import { EMPTY_CHATS_TEXT } from '@/constants';
import { ActivityPanel } from '../activity/ActivityPanel';
import { ChatSearch } from './ChatSearch';
import { ConversationList } from './ConversationList';
import { NewChatPanel } from './NewChatPanel';
import { NewGroupPanel } from '../groups/NewGroupPanel';
import { NotificationBanner } from './NotificationBanner';
import { SettingsPanel } from '../settings/SettingsPanel';
import { SidebarTabs } from './SidebarTabs';
import { ChatFilters } from './ChatFilters';
import { ChatsHeader } from './ChatsHeader';
import { ChatSelectionBar } from './ChatSelectionBar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorNotice } from '@/components/ui/ErrorNotice';
import { deleteChats } from '@/lib/conversations/deleteChats';
import { DELETE_CHATS_TEXTS } from './constants';

// The left column: header, the current tab's panel, and the tab bar.
// The search text lives here (nothing else uses it); what the page also
// needs comes in as props; what's open comes from the stores (lib/stores).
export function Sidebar({
  hiddenOnPhone,
  user,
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
  // "…" → Select chats: the picked chats' ids (null: not selecting), and
  // its Delete dialog
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // only chats still in the list (one may leave while picked)
  const pickedItems =
    selected && items
      ? items.filter((i) => selected.has(i.conversation.id))
      : [];
  const pickedIds = selected
    ? new Set(pickedItems.map((i) => i.conversation.id))
    : undefined;

  function stopSelecting() {
    setSelected(null);
    setConfirmingDelete(false);
  }

  function toggleSelect(conversationId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(conversationId)) next.delete(conversationId);
      else next.add(conversationId);
      return next;
    });
  }

  // Escape stops selecting (not while its dialog is open: that closes first)
  const selecting = selected !== null;
  useEffect(() => {
    if (!selecting || confirmingDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selecting, confirmingDelete]);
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
    // phones: the whole width, or hidden while something is open on the
    // right; md and up: a 384 px column
    <aside
      className={`w-full shrink-0 flex-col border-line bg-surface md:flex md:w-96 md:border-r ${
        hiddenOnPhone ? 'hidden' : 'flex'
      }`}
    >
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
        // no padding / scroll here: the panel has its own (a fixed search
        // box, the letter index on the right)
        <div className="flex min-h-0 flex-1 flex-col">
          <NewChatPanel
            myId={user.id}
            contacts={contacts}
            onSelect={(found) => {
              setNewChatOpen(false);
              void chat.selectUser(found);
            }}
            onNewGroup={() => setNewGroupOpen(true)}
            onClose={() => setNewChatOpen(false)}
          />
        </div>
      ) : (
        // the header stays put; the rest scrolls under it
        <div className="flex min-h-0 flex-1 flex-col">
          <ChatsHeader
            selectedCount={pickedIds ? pickedIds.size : null}
            onStartSelect={() => setSelected(new Set())}
            onCancelSelect={stopSelecting}
          />
          <div className="flex-1 overflow-y-auto px-3 pb-3">
            <NotificationBanner />
            <ChatSearch
              query={query}
              onQueryChange={setQuery}
              onNewChat={() => {
                stopSelecting();
                setNewChatOpen(true);
              }}
            />
            <ChatFilters active={filter} onChange={setFilter} />
            {openError && (
              <div className="mt-3">
                <ErrorNotice text={openError} onDismiss={chat.dismissError} />
              </div>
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
                selectedIds={pickedIds}
                onToggleSelect={toggleSelect}
              />
            </div>
          </div>
          {pickedIds && (
            <ChatSelectionBar
              count={pickedIds.size}
              // "all" = every chat shown now (the chip and search apply)
              allSelected={
                !!shownItems?.length &&
                shownItems.every((i) => pickedIds.has(i.conversation.id))
              }
              onToggleAll={() =>
                setSelected(
                  shownItems?.every((i) => pickedIds.has(i.conversation.id))
                    ? new Set()
                    : new Set(shownItems?.map((i) => i.conversation.id)),
                )
              }
              onDelete={() => setConfirmingDelete(true)}
            />
          )}
          {confirmingDelete && pickedItems.length > 0 && (
            <ConfirmDialog
              {...dialogTexts(pickedItems)}
              onConfirm={() => {
                stopSelecting();
                void deleteChats(pickedItems);
              }}
              onClose={() => setConfirmingDelete(false)}
            />
          )}
        </div>
      )}
      <SidebarTabs
        active={tab}
        onChange={(next) => {
          stopSelecting(); // select mode is the Chats tab's
          changeTab(next);
        }}
        counts={{ chats: unreadChatsCount(items), activity: unreadActivity }}
      />
    </aside>
  );
}

// a group's title against the chat search text (case-insensitive)
function matchesTitle(title: string, query: string) {
  return title.toLowerCase().includes(query.trim().toLowerCase());
}

// "Delete 3 chats?": groups you're still in are left, and the text says so
function dialogTexts(picked: ConversationItem[]) {
  const groupsToLeave = picked.filter(
    ({ conversation }) =>
      conversation.type === 'group' && !conversation.removed,
  ).length;
  const [title, text, confirmLabel] = DELETE_CHATS_TEXTS(
    picked.length,
    groupsToLeave,
  );
  return { title, text, confirmLabel };
}
