'use client';

import { Spinner } from '@/components/ui/Spinner';
import { SidebarHeader } from '@/components/chat/SidebarHeader';
import { UserSearch } from '@/components/chat/UserSearch';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageList } from '@/components/chat/MessageList';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { useRequireAuth } from '@/lib/hooks/useRequireAuth';
import { useChat } from '@/lib/hooks/useChat';
import { useChatSocket } from '@/lib/hooks/useChatSockets';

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
  } = useChat(user?.id, accessToken);

  useChatSocket(accessToken, (e) => {
    if (e.type === 'message.new') receive(e.message);
  });
  
  if (loading) return <Spinner />;
  if (!user || !accessToken) return null;

  return (
    <div className="flex h-screen">
      <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <SidebarHeader user={user} onLogout={logout} />
        <div className="flex-1 overflow-y-auto p-3">
          <UserSearch onSelect={selectUser} />
          {openError && (
            <p className="mt-2 px-1 text-sm text-red-600">{openError}</p>
          )}
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        {active ? (
          <>
            <ChatHeader user={active.user} />
            <MessageList
              messages={messages}
              myId={user.id}
              onRetry={retry}
              hasOlder={hasOlder}
              loadingOlder={loadingOlder}
              onLoadOlder={loadOlder}
            />
            <MessageComposer onSend={send} />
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
