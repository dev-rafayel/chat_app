'use client';

import type { SettingsView, SidebarTab } from '@/components/chat/types';
import { FavoritesPanel } from '@/components/chat/settings/FavoritesPanel';
import { PrivacyPanel } from '@/components/chat/settings/PrivacyPanel';
import { useFavorites } from '@/lib/hooks/people/useFavorites';
import { useBlocks } from '@/lib/hooks/people/useBlocks';
import { BlockedBar } from '@/components/chat/conversation/BlockedBar';
import { RemovedBar } from '@/components/chat/conversation/RemovedBar';
import type { AppNotification } from '@chat/shared';
import { useEffect, useRef, useState } from 'react';
import { ChatPageSkeleton } from '@/components/chat/ChatPageSkeleton';
import { ChatHeader } from '@/components/chat/conversation/ChatHeader';
import { MessageList } from '@/components/chat/conversation/MessageList';
import { MessageComposer } from '@/components/chat/conversation/MessageComposer';
import { useRequireAuth } from '@/lib/hooks/auth/useRequireAuth';
import { useChat } from '@/lib/hooks/conversation/useChat';
import { useChatSocket } from '@/lib/hooks/realtime/useChatSockets';
import { useConversations } from '@/lib/hooks/sidebar/useConversations';
import { useTyping } from '@/lib/hooks/conversation/useTyping';
import { usePresence } from '@/lib/hooks/realtime/usePresence';
import { useVisible } from '@/lib/hooks/common/useVisible';
import { useMarkRead } from '@/lib/hooks/conversation/useMarkRead';
import { handleChatEvent } from '@/lib/realtime/chatEvents';
import { usePins } from '@/lib/hooks/conversation/usePins';
import { useNotificationSettings } from '@/lib/hooks/settings/useNotificationSettings';
import { WelcomeName } from '@/components/chat/settings/WelcomeName';
import { squarePhoto } from '@/lib/avatar/avatarPhoto';
import { useMessageSearch } from '@/lib/hooks/conversation/useMessageSearch';
import { MessageSearchBar } from '@/components/chat/conversation/MessageSearchBar';
import { PinnedBar } from '@/components/chat/conversation/PinnedBar';
import { NotificationsPanel } from '@/components/chat/settings/NotificationsPanel';
import { Sidebar } from '@/components/chat/sidebar/Sidebar';
import { ProfilePanel } from '@/components/chat/settings/ProfilePanel';
import { AccountPanel } from '@/components/chat/settings/AccountPanel';
import { GroupInfoModal } from '@/components/chat/groups/GroupInfoModal';
import { useRouter } from 'next/navigation';
import {
  addGroupMembers,
  leaveGroup,
  dismissGroupAdmin,
  makeGroupAdmin,
  removeGroupMember,
  renameGroup,
  uploadGroupPhoto,
  removeGroupPhoto,
} from '@/lib/api';
import { DELETE_REMOVED_GROUP_CONFIRM_TEXT, userPagePath } from '@/constants';
import { errorContext, logger } from '@/lib/logger';
import { formatLastSeen } from '@/lib/realtime/lastSeen';
import { useNotifications } from '@/lib/hooks/activity/useNotifications';
import type {
  ConversationItem,
  GroupConversation,
  UiMessage,
} from '@/lib/types';
import { nameOf, typingText } from '@/lib/users';
import { mentionedIds } from '@/lib/messages/mentions';
import type { Mentionable } from '@/lib/types';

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
  const router = useRouter();
  const {
    active,
    close,
    messages,
    openError,
    loadingHistory,
    prefetch,
    forget,
    hasOlder,
    loadingOlder,
    selectUser,
    selectGroup,
    loadOlder,
    catchUp,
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
    onCreated,
    onMemberLeft,
    onRenamed,
    onPhotoChanged,
    onAdminChanged,
    onAdminDismissed,
    onMuted,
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
  // the "New group" panel, the same way
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  // the group whose info dialog is open (ⓘ). An id, not true/false: opening
  // another chat closes it without any extra code (the ids won't match)
  const [infoFor, setInfoFor] = useState<string | null>(null);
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
  // Settings → Notifications (the account's switches; the device's are in
  // lib/deviceSettings)
  const notificationSettings = useNotificationSettings(accessToken);
  // the open chat's pinned messages (the bar under the header)
  const pins = usePins(accessToken, active?.conversation?.id);
  const pinnedIds = new Set(pins.pins.map((p) => p.message.id));
  // the badge on the Chats tab: chats (people) with something unread,
  // counted from the full list, not the search-filtered one
  // Settings → Notifications → Muted chats: their names
  const mutedChats =
    conversations.items?.flatMap(({ conversation, user }) =>
      conversation.muted
        ? [
            {
              id: conversation.id,
              name:
                conversation.type === 'group'
                  ? conversation.title
                  : user
                    ? nameOf(user)
                    : 'Deleted user',
            },
          ]
        : [],
    ) ?? [];
  // (muted chats don't count: they don't ask for attention)
  const unreadChats =
    conversations.items?.filter(
      (i) => i.conversation.unreadCount > 0 && !i.conversation.muted,
    ).length ?? 0;

  // the person behind a notification (or a group message), if they're in
  // the chat list: a direct chat with them, or a group they're in
  function actorOf(actorId: string) {
    return conversations.people.get(actorId) ?? null;
  }

  // anyone's name in the open chat, for quotes: "You", the other person of
  // a direct chat, or a group member
  function personName(userId: string) {
    if (userId === user?.id) return 'You';
    const person =
      active?.type === 'direct' && active.user.id === userId
        ? active.user
        : actorOf(userId);
    return person ? nameOf(person) : 'Someone';
  }

  // the message being answered, and its chat. Only shown while that chat is
  // open; found in the loaded messages, so an edit shows and a delete ends it
  const [replying, setReplying] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);
  const replyTo =
    (replying?.chatId === active?.conversation?.id &&
      messages.find((m) => m.id === replying?.messageId)) ||
    null;

  function startReply(message: UiMessage) {
    const chatId = active?.conversation?.id;
    if (!chatId || !message.id) return;
    setEditing(null); // one at a time: answering or editing
    setReplying({ chatId, messageId: message.id });
  }

  // a chat list row (or a notification's chat) was clicked: open it
  function openItem(item: ConversationItem) {
    if (item.conversation.type === 'group') selectGroup(item.conversation);
    // the row knows its chat: no "does one exist?" request first
    else if (item.user) selectUser(item.user, item.conversation);
  }

  // a chat list row is about to be clicked: fetch its messages now (not the
  // one that's already open)
  function prefetchItem(item: ConversationItem) {
    if (item.conversation.id !== active?.conversation?.id) {
      prefetch(item.conversation.id);
    }
  }

  // a group was just made here: open it (the list reloads on its own, from
  // the conversation.created event)
  function openNewGroup(conversation: GroupConversation) {
    setTab('chats');
    selectGroup(conversation);
  }

  // opening Activity (tab or bell) marks what it shows as read, like Slack
  function changeTab(next: SidebarTab) {
    setTab(next);
    if (next === 'activity') void notifications.open();
  }

  // the message to scroll to and flash once its chat is open
  const [focusMessageId, setFocusMessageId] = useState<string | null>(null);
  // 🔍 in the header: search in the open (saved) chat; each match found
  // scrolls there like a click in Activity does
  const search = useMessageSearch(
    accessToken,
    active?.conversation?.id,
    setFocusMessageId,
  );

  // a notification was clicked (Activity row or pop-up): open that chat
  // at exactly that message
  function openNotification(n: AppNotification) {
    setTab('chats');
    setNewChatOpen(false);
    setNewGroupOpen(false);
    // its chat: a group, or the direct chat with the actor
    const item = conversations.items?.find(
      (i) => i.conversation.id === n.conversationId,
    );
    const actor = actorOf(n.actorId);
    if (!item && !actor) return;
    setFocusMessageId(n.messageId);
    if (item) openItem(item);
    else if (actor) selectUser(actor);
  }

  // the open group, as the chat list has it now (members change when the list
  // reloads); the copy from when it was opened, until the list has it
  const listed =
    active?.type === 'group'
      ? conversations.items?.find(
          (i) => i.conversation.id === active.conversation.id,
        )?.conversation
      : undefined;
  const openGroup =
    active?.type === 'group'
      ? listed?.type === 'group'
        ? listed
        : active.conversation
      : null;
  const groupInfo =
    openGroup && openGroup.id === infoFor && !rightPanel ? openGroup : null;

  // anyone's username, for @mentions: yours, or someone the list knows
  function usernameOf(userId: string) {
    if (userId === user?.id) return user.username;
    return actorOf(userId)?.username ?? null;
  }

  // who you can @mention in the open group: the members but you (ones
  // whose names are loaded). None if you were removed (you can't write)
  const mentionable: Mentionable[] | undefined =
    openGroup && !openGroup.removed
      ? openGroup.memberIds.flatMap((id) => {
          const person = id === user?.id ? null : actorOf(id);
          return person
            ? [{ id, username: person.username, name: nameOf(person) }]
            : [];
        })
      : undefined;
  // who a text you wrote @mentions (groups only)
  function mentionsIn(body: string) {
    return mentionable ? mentionedIds(body, mentionable) : undefined;
  }

  // An open group can mention people the list doesn't know: someone who
  // left but wrote messages, or "Ann removed Bob". Load their names. Through
  // a ref: run when the ids change, not on every render
  const namesKey =
    active?.type === 'group'
      ? [
          ...new Set(
            messages.flatMap((m) => [m.authorId, ...(m.userIds ?? [])]),
          ),
        ]
          .filter((id) => !conversations.people.has(id))
          .join(',')
      : '';
  const loadPeopleRef = useRef(conversations.loadPeople);
  useEffect(() => {
    loadPeopleRef.current = conversations.loadPeople;
  });
  useEffect(() => {
    if (namesKey) void loadPeopleRef.current(namesKey.split(','));
  }, [namesKey]);

  const watchIds = [
    ...new Set([
      // online dots are for people: the other side of each direct chat
      ...(conversations.items ?? []).flatMap((i) =>
        i.conversation.type === 'direct' ? [i.conversation.otherUserId] : [],
      ),
      ...(active?.type === 'direct' ? [active.user.id] : []),
      // the open group info: online / last seen under each member
      ...(groupInfo?.memberIds ?? []).filter((id) => id !== user?.id),
    ]),
  ].slice(0, 100);
  const watchKey = watchIds.join(','); // a string: the same ids = the same key

  // every live event goes through handleChatEvent (lib/chatEvents.ts),
  // with what it needs from this page
  const { sendEvent, connected, reconnects } = useChatSocket(accessToken, (e) =>
    handleChatEvent(e, {
      myId: user?.id,
      openConversationId: active?.conversation?.id,
      chatOnScreen,
      pageVisible: visible,
      chat: {
        receive,
        applyEdit,
        applyReactions,
        close,
        forget,
        onDeleted: handleDeleted,
      },
      conversations: {
        onMessage,
        onMessageUpdated,
        onMessageDeleted,
        onRead,
        onCreated,
        onMemberLeft,
        onRenamed,
        onPhotoChanged,
        onAdminChanged,
        onAdminDismissed,
        onMuted,
      },
      pins,
      notificationSettings,
      isGroupChat: (id) =>
        conversations.items?.find((i) => i.conversation.id === id)?.conversation
          .type === 'group',
      typing,
      presence: { onPresence },
      notifications,
      actorOf,
      openNotification,
    }),
  );

  // After a reconnect, live events from while the socket was down are lost:
  // fetch the chat list and the open chat again. Through a ref: the effect
  // must run once per reconnect, not whenever these functions change (they
  // are new on every render)
  const catchUpRef = useRef(() => {});
  useEffect(() => {
    catchUpRef.current = () => {
      forget(); // prefetched pages may miss what happened while offline
      conversations.refresh();
      void catchUp();
      void notifications.refresh(); // the bell: count and Activity
      pins.reload(); // pins and unpins that were missed
    };
  });
  useEffect(() => {
    if (reconnects > 0) catchUpRef.current(); // 0: the first connect, nothing missed
  }, [reconnects]);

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

  // the top of the open chat: a person (typing… / online / @username),
  // or a group ("Ann is typing…" / "3 members")
  const typingNames = typing.typingIn(active?.conversation?.id).map((id) => {
    const person = actorOf(id);
    return person ? nameOf(person) : 'Someone';
  });

  // under a person's name (main's "last seen" rule, used by headerProps)
  function directStatus(person: { id: string; username: string }): string {
    if (typingNames.length > 0) return 'typing…';
    return presenceText(person);
  }

  // online / last seen … / @username when we don't know (hidden, or never
  // seen since the gateway started)
  function presenceText(person: { id: string; username: string }): string {
    if (isOnline(person.id)) return 'online';
    const seenAt = lastSeen(person.id);
    return seenAt ? formatLastSeen(seenAt) : `@${person.username}`;
  }

  // who you can put in a group: the people you have direct chats with, but
  // not ones you blocked (the server refuses them; someone who blocked YOU
  // can't be hidden here, you don't know it: the server refuses those too)
  const contacts =
    conversations.items?.flatMap((i) =>
      i.conversation.type === 'direct' && i.user && !blocks.ids.has(i.user.id)
        ? [i.user]
        : [],
    ) ?? [];

  // the bell in the header: the open chat as the list has it (whether it's
  // muted lives there). None for a direct chat not saved yet, or a group
  // you were removed from
  const openListed = active?.conversation
    ? conversations.items?.find(
        (i) => i.conversation.id === active.conversation!.id,
      )?.conversation
    : undefined;
  const muteProps =
    openListed && !openGroup?.removed
      ? {
          muted: openListed.muted,
          onToggleMute: () =>
            void conversations.setMuted(openListed.id, !openListed.muted),
        }
      : {};

  const searchProps = active?.conversation
    ? { searchOpen: search.open, onToggleSearch: search.toggle }
    : {};

  const headerProps = openGroup
    ? {
        ...muteProps,
        ...searchProps,
        title: openGroup.title,
        avatar: { group: true, src: openGroup.avatarUrl },
        status: openGroup.removed
          ? 'You were removed'
          : typingText(typingNames) || `${openGroup.memberIds.length} members`,
        infoOpen: groupInfo !== null,
        onToggleInfo: () => setInfoFor(groupInfo ? null : openGroup.id),
      }
    : active?.type === 'direct'
      ? {
          ...muteProps,
          ...searchProps,
          title: nameOf(active.user),
          avatar: {
            src: active.user.avatarUrl,
            online: isOnline(active.user.id),
          },
          // typing… beats online, online beats last seen, then @username
          status: directStatus(active.user),
          favorite: favorites.ids.has(active.user.id),
          onToggleFavorite: () => favorites.toggle(active.user.id),
          blocked: blocks.ids.has(active.user.id),
          onToggleBlock: () =>
            blocks.ids.has(active.user.id)
              ? blocks.unblock(active.user.id)
              : blocks.block(active.user.id),
        }
      : null;

  // a group you were removed from: "Delete chat" takes it out of your list
  // (the server only deletes your own row; nobody else is told)
  async function deleteRemovedGroup(conversationId: string) {
    if (!accessToken || !user) return;
    if (!window.confirm(DELETE_REMOVED_GROUP_CONFIRM_TEXT)) return;
    try {
      await leaveGroup(accessToken, conversationId);
      setInfoFor(null);
      onMemberLeft(conversationId, user.id, user.id, false);
      close(conversationId);
    } catch (err) {
      logger.warn('delete chat failed', {
        conversationId,
        ...errorContext(err),
      });
    }
  }

  // a direct chat with someone you blocked: the composer is replaced by
  // "You blocked …" (groups aren't affected by blocks)
  const blockedUserId =
    active?.type === 'direct' && blocks.ids.has(active.user.id)
      ? active.user.id
      : null;

  if (loading) return <ChatPageSkeleton />;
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
        onNewChatOpenChange={(open) => {
          setNewChatOpen(open);
          if (open) setNewGroupOpen(false);
        }}
        newGroupOpen={newGroupOpen}
        onNewGroupOpenChange={(open) => {
          setNewGroupOpen(open);
          if (open) setNewChatOpen(false);
        }}
        onGroupCreated={openNewGroup}
        conversations={{
          ...conversations,
          activeId: active?.conversation?.id,
          isOnline,
        }}
        openError={openError}
        onSelectUser={selectUser}
        onOpenItem={openItem}
        contacts={contacts}
        onPrefetchItem={prefetchItem}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* only on the Settings tab: back on Chats, the chat shows again */}
        {rightPanel === 'profile' ? (
          <ProfilePanel
            user={user}
            accessToken={accessToken}
            onClose={() => setSettingsView(null)}
            onLogout={logout}
          />
        ) : rightPanel === 'favorites' ? (
          <FavoritesPanel
            people={favoritePeople}
            onOpenChat={(person) => {
              setTab('chats');
              setNewChatOpen(false); // or the sidebar shows it, not the chats
              setNewGroupOpen(false);
              setSettingsView(null);
              selectUser(person);
            }}
            onRemove={favorites.remove}
            onClose={() => setSettingsView(null)}
          />
        ) : rightPanel === 'notifications' ? (
          <NotificationsPanel
            settings={notificationSettings.settings}
            error={notificationSettings.error}
            onChange={(key, value) =>
              void notificationSettings.change(key, value)
            }
            mutedChats={mutedChats}
            onUnmute={(id) => void conversations.setMuted(id, false)}
            onClose={() => setSettingsView(null)}
          />
        ) : rightPanel === 'privacy' ? (
          <PrivacyPanel
            accessToken={accessToken}
            blockedIds={blocks.ids}
            onUnblock={blocks.unblock}
            onClose={() => setSettingsView(null)}
          />
        ) : rightPanel === 'account' ? (
          <AccountPanel
            accessToken={accessToken}
            onLogout={logout}
            onClose={() => setSettingsView(null)}
          />
        ) : active && headerProps ? (
          <>
            <ChatHeader {...headerProps} />
            {search.open && (
              <MessageSearchBar
                query={search.query}
                onQueryChange={search.setQuery}
                count={search.matches.length}
                more={search.more}
                index={search.index}
                loading={search.loading}
                error={search.error}
                onOlder={search.older}
                onNewer={search.newer}
                onClose={search.close}
              />
            )}
            <PinnedBar
              // a new pin: start again at the newest
              key={pins.pins[0]?.message.id ?? 'none'}
              pins={pins.pins}
              personName={personName}
              onOpen={setFocusMessageId}
              onUnpin={openGroup?.removed ? undefined : pins.unpin}
            />
            <MessageList
              messages={messages}
              myId={user.id}
              onRetry={retry}
              hasOlder={hasOlder}
              loadingOlder={loadingOlder}
              onLoadOlder={loadOlder}
              onStartEdit={(m) => {
                setReplying(null);
                setEditing(m);
              }}
              editingId={editing?.id}
              onDelete={(id) => {
                if (editing?.id === id) setEditing(null);
                remove(id);
              }}
              focusId={focusMessageId}
              onFocused={() => setFocusMessageId(null)}
              highlight={search.highlight}
              onReact={react}
              onReply={startReply}
              pinnedIds={pinnedIds}
              onPin={pins.pin}
              onUnpin={pins.unpin}
              onOpenQuote={setFocusMessageId}
              personName={personName}
              usernameOf={active.type === 'group' ? usernameOf : undefined}
              readOnly={!!openGroup?.removed}
              loading={loadingHistory}
              authorName={
                active.type === 'group'
                  ? (id) => {
                      const person = actorOf(id);
                      return person ? nameOf(person) : 'Someone';
                    }
                  : undefined
              }
            />
            {blockedUserId ? (
              <BlockedBar onUnblock={() => blocks.unblock(blockedUserId)} />
            ) : openGroup?.removed ? (
              <RemovedBar
                onDelete={() => void deleteRemovedGroup(openGroup.id)}
              />
            ) : (
              <MessageComposer
                // a new key = a fresh composer whose draft starts from the
                // edited message's text (or empty when not editing)
                key={editing?.id ?? 'new'}
                editing={editing}
                onEdit={(id, body) => {
                  setEditing(null);
                  edit(id, body, mentionsIn(body));
                }}
                onCancelEdit={() => setEditing(null)}
                replyingTo={
                  replyTo && {
                    id: replyTo.id!,
                    name: personName(replyTo.authorId),
                    body: replyTo.body,
                  }
                }
                onCancelReply={() => setReplying(null)}
                mentionable={mentionable}
                onSend={(body) => {
                  send(body, replyTo ?? undefined, mentionsIn(body));
                  setReplying(null);
                }}
                // a direct chat not saved yet has no id: no "typing" until
                // its first message creates it
                onTyping={() =>
                  active.conversation &&
                  typing.notifyTyping(active.conversation.id, sendEvent)
                }
              />
            )}
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
            Select a chat or search for someone
          </div>
        )}
      </main>

      {groupInfo && (
        <GroupInfoModal
          conversation={groupInfo}
          people={conversations.people}
          myId={user.id}
          contacts={contacts}
          onOpenUser={(userId) => router.push(userPagePath(userId))}
          statusOf={presenceText}
          onAddMembers={async (userIds) => {
            await addGroupMembers(accessToken, groupInfo.id, userIds);
            onCreated(); // the list again: new members' names and count
          }}
          onRemoveMember={async (userId) => {
            await removeGroupMember(accessToken, groupInfo.id, userId);
            onCreated();
          }}
          onMakeAdmin={async (userId) => {
            await makeGroupAdmin(accessToken, groupInfo.id, userId);
            onAdminChanged(groupInfo.id, userId); // the socket event does too
          }}
          onDismissAdmin={async (userId) => {
            await dismissGroupAdmin(accessToken, groupInfo.id, userId);
            onAdminDismissed(groupInfo.id, userId); // the socket event does too
          }}
          onRename={async (title) => {
            await renameGroup(accessToken, groupInfo.id, title);
            onRenamed(groupInfo.id, title); // the socket event does too
          }}
          onChangePhoto={async (file) => {
            const { conversation } = await uploadGroupPhoto(
              accessToken,
              groupInfo.id,
              await squarePhoto(file),
            );
            if (conversation.type === 'group')
              onPhotoChanged(groupInfo.id, conversation.avatarUrl); // the socket event does too
          }}
          onRemovePhoto={async () => {
            await removeGroupPhoto(accessToken, groupInfo.id);
            onPhotoChanged(groupInfo.id, null);
          }}
          onLeave={async () => {
            await leaveGroup(accessToken, groupInfo.id);
            // the socket event does the same; doing it now feels instant
            setInfoFor(null);
            onMemberLeft(groupInfo.id, user.id, user.id, false);
            close(groupInfo.id);
          }}
          onClose={() => setInfoFor(null)}
        />
      )}
    </div>
  );
}
