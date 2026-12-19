'use client';

import { useState } from 'react';
import type { AppNotification } from '@chat/shared';
import type { SettingsView, SidebarTab } from '@/components/chat/types';
import type {
  ConversationItem,
  GroupConversation,
  SearchUser,
} from '@/lib/types';
import type { ChatNavigationInput } from './types';

// What's open on the chat page: the sidebar tab, the New chat / New group
// panels, a Settings panel on the right, a group's info dialog, and the
// message to jump to. Plus the ways to open a chat (a row, a notification,
// a favorite, a new group)
export function useChatNavigation({
  chat,
  items,
  openId,
  actorOf,
  onOpenActivity,
}: ChatNavigationInput) {
  const [tab, setTab] = useState<SidebarTab>('chats');
  // the "New chat" / "New group" panels replace the chat list while open
  // (one at a time: opening one closes the other)
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  // a Settings row's panel on the right (only while on the Settings tab)
  const [settingsView, setSettingsView] = useState<SettingsView | null>(null);
  // the group whose info dialog is open (ⓘ). An id, not true/false: opening
  // another chat closes it without any extra code (the ids won't match)
  const [infoFor, setInfoFor] = useState<string | null>(null);
  // the message to scroll to and flash once its chat is open
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);

  // a chat list row (or a notification's chat) was clicked
  function openItem(item: ConversationItem) {
    if (item.conversation.type === 'group') chat.selectGroup(item.conversation);
    // the row knows its chat: no "does one exist?" request first
    else if (item.user) chat.selectUser(item.user, item.conversation);
  }
  // a row is about to be clicked: fetch its messages now (not the open one)
  function prefetchItem(item: ConversationItem) {
    if (item.conversation.id !== openId) chat.prefetch(item.conversation.id);
  }
  // back to the chat list, with nothing covering it
  function showChats() {
    setTab('chats');
    setNewChatOpen(false);
    setNewGroupOpen(false);
  }

  return {
    tab,
    settingsView,
    setSettingsView,
    // a Settings panel replaces the chat on the right
    rightPanel: tab === 'settings' ? settingsView : null,
    infoFor,
    setInfoFor,
    focusMessageId,
    setFocusMessageId,
    newChatOpen,
    newGroupOpen,
    setNewChatOpen(open: boolean) {
      setNewChatOpen(open);
      if (open) setNewGroupOpen(false);
    },
    setNewGroupOpen(open: boolean) {
      setNewGroupOpen(open);
      if (open) setNewChatOpen(false);
    },
    openItem,
    prefetchItem,
    // opening Activity (tab or bell) marks what it shows as read, like Slack
    changeTab(next: SidebarTab) {
      setTab(next);
      if (next === 'activity') onOpenActivity();
    },
    // a group was just made here: open it (the list reloads on its own,
    // from the conversation.created event)
    openNewGroup(conversation: GroupConversation) {
      setTab('chats');
      chat.selectGroup(conversation);
    },
    // a favorite was clicked in Settings: its chat, on the Chats tab
    openFavorite(person: SearchUser) {
      showChats();
      setSettingsView(null);
      chat.selectUser(person);
    },
    // a notification was clicked (Activity row or pop-up): open that chat
    // at exactly that message
    openNotification(n: AppNotification) {
      showChats();
      const item = items?.find((i) => i.conversation.id === n.conversationId);
      const actor = actorOf(n.actorId);
      if (!item && !actor) return;
      setFocusMessageId(n.messageId);
      if (item) openItem(item);
      else if (actor) chat.selectUser(actor);
    },
  };
}
