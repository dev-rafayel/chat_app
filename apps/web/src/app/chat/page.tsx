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
import { useWelcomeScreen } from '@/lib/hooks/settings/useWelcomeScreen';
import { useChatPeople } from '@/lib/hooks/people/useChatPeople';
import { useLiveEvents } from '@/lib/hooks/realtime/useLiveEvents';
import { useVisible } from '@/lib/hooks/common/useVisible';
import { closeActive, resetChat, useChatStore } from '@/lib/stores/chat';
import {
  loadPeople,
  onRead,
  refreshConversations,
  resetConversations,
  useConversationsStore,
} from '@/lib/stores/conversations';
import {
  focus,
  resetNavigation,
  setInfoFor,
  setNewChatOpen,
  useNavigation,
  useRightPanel,
} from '@/lib/stores/navigation';
import {
  loadUnreadCount,
  resetNotifications,
} from '@/lib/stores/notifications';
import {
  loadNotificationSettings,
  resetNotificationSettings,
} from '@/lib/stores/notificationSettings';
import { resetPins } from '@/lib/stores/pins';
import { blocks, favorites } from '@/lib/stores/people';
import { resetPresence, usePresence } from '@/lib/stores/presence';
import { notifyTyping, resetTyping, useTypingIn } from '@/lib/stores/typing';
import {
  contactsOf,
  favoritePeopleOf,
  findListed,
} from '@/lib/conversations/chatList';
import { userPagePath } from '@/constants';

// The chat app: the sidebar on the left, on the right the open chat (or a
// Settings panel), and the group info dialog. The shared state lives in
// stores (lib/stores) that the pieces read themselves; this page keeps
// what's worked out from several of them, and the hooks still tied to it
export default function ChatPage() {
  const { user, accessToken, loading, logout } = useRequireAuth();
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
  const openId = active?.conversation?.id;
  const typingIn = useTypingIn(openId); // ids of who is typing there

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
  const { sendEvent } = useLiveEvents(accessToken, [
    ...(active?.type === 'direct' ? [active.user.id] : []),
    // the open group info: online / last seen under each member
    ...(groupInfo?.memberIds ?? []),
  ]);

  const header = chatHeaderProps({
    active,
    openGroup,
    typingNames: typingIn.map(who.nameById),
    isOnline: presence.isOnline,
    lastSeen: presence.lastSeen,
    search,
    onToggleInfo: () => setInfoFor(groupInfo ? null : (openGroup?.id ?? null)),
  });

  const favoritePeople = favoritePeopleOf(items, favoriteIds);
  const contacts = contactsOf(items, blockedIds);

  if (loading) return <ChatPageSkeleton />;
  if (!user || !accessToken) return null;

  // phones show one side at a time: the chat list, or what's open on the
  // right (a chat, a settings panel). md and up: both, side by side
  const mainOpen = !!rightPanel || !!(active && header);

  return (
    <div className="flex h-dvh">
      {welcome.open && (
        <WelcomeName username={user.username} onClosed={welcome.close} />
      )}
      <Sidebar
        hiddenOnPhone={mainOpen}
        user={user}
        favoritesCount={favoritePeople.length}
        contacts={contacts}
      />

      <main
        className={`min-w-0 flex-1 flex-col ${mainOpen ? 'flex' : 'hidden md:flex'}`}
      >
        {rightPanel ? (
          <SettingsContent
            view={rightPanel}
            user={user}
            accessToken={accessToken}
            onLogout={logout}
            favoritePeople={favoritePeople}
          />
        ) : active && header ? (
          <OpenChat
            myId={user.id}
            conversationId={openId}
            header={{ ...header, onBack: closeActive }}
            search={search}
            personName={who.personName}
            usernameOf={isGroup ? who.usernameOf : undefined}
            authorName={isGroup ? who.nameById : undefined}
            mentionable={who.mentionable}
            mentionsIn={who.mentionsIn}
            removed={!!openGroup?.removed}
            adminsOnly={
              !!openGroup?.onlyAdminsSend &&
              !openGroup.adminIds.includes(user.id)
            }
            // a direct chat with someone you blocked: "You blocked …"
            // instead of the composer (groups aren't affected by blocks)
            blockedUserId={
              active.type === 'direct' && blockedIds.has(active.user.id)
                ? active.user.id
                : null
            }
            // the other person deleted their account: read-only
            partnerDeleted={active.type === 'direct' && !!active.user.deleted}
            // a direct chat not saved yet has no id: no "typing" until its
            // first message creates it
            onTyping={() => openId && notifyTyping(openId, sendEvent)}
          />
        ) : (
          // nothing open (wide screens only: phones show the list instead)
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent">
              <svg
                viewBox="0 0 24 24"
                className="size-8"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
              </svg>
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-lg font-semibold">Your messages</span>
              <span className="text-sm text-muted">
                Pick a chat on the left, or start a new one.
              </span>
            </span>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover"
            >
              New chat
            </button>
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
    void loadUnreadCount(accessToken);
    void loadNotificationSettings(accessToken);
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
      resetPins();
      resetNotifications();
      resetNotificationSettings();
    },
    [],
  );
}
