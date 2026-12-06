'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { useRouter } from 'next/navigation';
import { Spinner } from '@/components/ui/Spinner';
import { UserSearch } from '@/components/chat/UserSearch';
import { getConversationWith } from '@/lib/api';
import type { Conversation, SearchUser } from '@/lib/types';
import { ApiError } from '@/lib/apiError';

export default function ChatPage() {
  const [active, setActive] = useState<{
    conversation: Conversation | null;
    user: SearchUser;
  } | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  const { user, accessToken, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading) return <Spinner />;
  if (!user || !accessToken) return null;

  async function handleSelect(other: SearchUser) {
    setOpenError(null);
    try {
      // 200 if chat exists, 404 if not
      const { conversation } = await getConversationWith(
        accessToken!,
        other.id,
      );
      setActive({ conversation, user: other });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setActive({ conversation: null, user: other });
        return;
      }
      setActive(null);
      setOpenError(`Couldn't open a chat with ${other.displayName}`);
    }
  }

  return (
    <div className="flex h-screen">
      <aside className="flex w-80 shrink-0 flex-col border-r border-zinc-200 bg-white">
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <div className="flex flex-col">
            <span className="text-sm font-semibold">{user.displayName}</span>
            <span className="text-xs text-zinc-500">@{user.username}</span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
          >
            Log out
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-3">
          <UserSearch onSelect={handleSelect} />
          {openError && (
            <p className="mt-2 px-1 text-sm text-red-600">{openError}</p>
          )}
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        {active ? (
          <>
            <header className="flex flex-col border-b border-zinc-200 bg-white px-6 py-3">
              <span className="text-sm font-semibold">
                {active.user.displayName}
              </span>
              <span className="text-xs text-zinc-500">
                @{active.user.username}
              </span>
            </header>
            <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
              No messages yet
            </div>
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
