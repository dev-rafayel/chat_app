import { create } from 'zustand';
import type { AppNotification } from '@chat/shared';
import type { SettingsView, SidebarTab } from '@/components/chat/types';
import type {
  ConversationItem,
  GroupConversation,
  SearchUser,
} from '@/lib/types';
import * as chat from './chat';
import { openActivity } from './notifications';
import { useConversationsStore } from './conversations';
import type { Editing } from './types';

// What's open on the chat page. Any component reads what it needs
// (useNavigation((s) => s.tab)) instead of getting it through props
const initial = {
  tab: 'chats' as SidebarTab,
  // the "New chat" / "New group" panels replace the chat list (one at a time)
  newChatOpen: false,
  newGroupOpen: false,
  // a Settings row's panel on the right (shown only on the Settings tab)
  settingsView: null as SettingsView | null,
  // the group whose info dialog is open (ⓘ). An id, not true/false: opening
  // another chat closes it without any extra code (the ids won't match)
  infoFor: null as string | null,
  // the person whose "Contact info" dialog is open (a user id): the open
  // direct chat's person, or a member clicked in the open group's info
  profileFor: null as string | null,
  // the message to scroll to and flash once its chat is open
  focusMessageId: null as string | null,
  // the message being edited in the composer (a delete event ends it)
  editing: null as Editing,
};

export const useNavigation = create(() => initial);
const set = useNavigation.setState;

export const setTab = (tab: SidebarTab) => set({ tab });
// a tab was clicked. Opening Activity marks what it shows as read, like Slack
export function changeTab(tab: SidebarTab) {
  setTab(tab);
  if (tab === 'activity') void openActivity();
}
export const setNewChatOpen = (open: boolean) =>
  set(
    open ? { newChatOpen: true, newGroupOpen: false } : { newChatOpen: false },
  );
export const setNewGroupOpen = (open: boolean) =>
  set(
    open ? { newGroupOpen: true, newChatOpen: false } : { newGroupOpen: false },
  );
// the Chats tab, nothing covering the list
export const showChats = () =>
  set({ tab: 'chats', newChatOpen: false, newGroupOpen: false });
export const setSettingsView = (settingsView: SettingsView | null) =>
  set({ settingsView });
export const setInfoFor = (infoFor: string | null) => set({ infoFor });
export const setProfileFor = (profileFor: string | null) => set({ profileFor });
export const focus = (focusMessageId: string | null) => set({ focusMessageId });
export const setEditing = (editing: Editing) => set({ editing });
export const resetNavigation = () => set(initial);

// a Settings panel replaces the chat on the right (only on the Settings tab)
export const rightPanelOf = (s: typeof initial) =>
  s.tab === 'settings' ? s.settingsView : null;
export const useRightPanel = () => useNavigation(rightPanelOf);

// ---- the ways to open a chat

// a chat list row (or a notification's chat) was clicked
export function openItem(item: ConversationItem) {
  if (item.conversation.type === 'group') chat.selectGroup(item.conversation);
  // the row knows its chat: no "does one exist?" request first
  else if (item.user) chat.selectUser(item.user, item.conversation);
}

// a row is about to be clicked: fetch its messages now (not the open one)
export function prefetchItem(item: ConversationItem) {
  const openId = chat.useChatStore.getState().active?.conversation?.id;
  if (item.conversation.id !== openId) chat.prefetch(item.conversation.id);
}

// a group was just made here: open it (the list reloads on its own, from
// the conversation.created event)
export function openNewGroup(conversation: GroupConversation) {
  showChats();
  chat.selectGroup(conversation);
}

// a favorite was clicked in Settings: its chat, on the Chats tab
export function openFavorite(person: SearchUser) {
  showChats();
  setSettingsView(null);
  chat.selectUser(person);
}

// a notification was clicked (Activity row or pop-up): open that chat at
// exactly that message
export function openNotification(n: AppNotification) {
  showChats();
  const { items, people } = useConversationsStore.getState();
  const item = items?.find((i) => i.conversation.id === n.conversationId);
  const actor = people.get(n.actorId);
  if (!item && !actor) return;
  focus(n.messageId);
  if (item) openItem(item);
  else if (actor) chat.selectUser(actor);
}
