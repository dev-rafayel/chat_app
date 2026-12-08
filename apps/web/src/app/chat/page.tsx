'use client';

import { useState } from 'react';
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

export default function ChatPage() {
  const { user, accessToken, loading, logout } = useRequireAuth();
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
  } = useChat(user?.id, accessToken);

  // the message being edited in the composer, or null (writing a new one)
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(
    null,
  );

  const { onMessage, onMessageUpdated, ...conversations } =
    useConversations(accessToken);

  // the search box text lives here, not in UserSearch: the sidebar shows
  // either the search results or the chat list, never both
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';

  const typing = useTyping();
  const { sendEvent } = useChatSocket(accessToken, (e) => {
    if (e.type === 'message.new') {
      receive(e.message);
      onMessage(e.message);
      typing.clear(e.message.authorId);
    }
    if (e.type === 'typing') {
      typing.onTyping(e.fromUserId);
    }
    if (e.type === 'message.updated') {
      applyEdit(e.message);
      onMessageUpdated(e.message);
    }
  });

  if (loading) return <Spinner />;
  if (!user || !accessToken) return null;

  return (
    <div className="flex h-screen">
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
