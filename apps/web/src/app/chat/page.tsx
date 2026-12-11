'use client';

import { useState, useEffect } from 'react';
import { Spinner } from '@/components/ui/Spinner';
import { SidebarHeader } from '@/components/chat/SidebarHeader';
import { UserSearch } from '@/components/chat/UserSearch';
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
  } =
    useConversations(accessToken);

  // deleting the message that is being edited: leave edit mode first
  function handleDeleted(messageId: string) {
    if (editing?.id === messageId) setEditing(null);
    applyDelete(messageId);
  }

  // the search box text lives here, not in UserSearch: the sidebar shows
  // either the search results or the chat list, never both
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';

  const visible = useVisible();
  const newestId = messages.findLast((m) => m.id)?.id;
  useMarkRead(accessToken, active?.conversation?.id, newestId, visible, onRead);

  const typing = useTyping();
  const { isOnline, onPresence, reset } = usePresence();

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
        visible && e.message.conversationId === active?.conversation?.id;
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
        <div className="flex-1 overflow-y-auto p-3">
          <UserSearch
            query={query}
            onQueryChange={setQuery}
            onSelect={selectUser}
          />
          {openError && (
            <p className="mt-2 px-1 text-sm text-red-600">{openError}</p>
          )}
          {/* only the list is hidden while searching: its data comes from
              useConversations above, which keeps live-updating */}
          {!searching && (
            <div className="mt-3">
              <ConversationList
                {...conversations}
                activeId={active?.conversation?.id}
                onSelect={selectUser}
                isOnline={isOnline}
              />
            </div>
          )}
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        {active ? (
          <>
            <ChatHeader
              user={active.user}
              typing={typing.isTyping(active.user.id)}
              online={isOnline(active.user.id)}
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
