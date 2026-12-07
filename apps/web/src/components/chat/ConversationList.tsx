import { UserLabel } from './UserLabel';
import type { ConversationListProps } from './types';

// today: "14:05"; earlier: "Dec 3"
function formatWhen(iso: string) {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// Only displays rows: the data comes from useConversations in the page.
export function ConversationList({
  items,
  loading,
  error,
  activeId,
  onSelect,
}: ConversationListProps) {
  if (loading) {
    return <p className="px-1 text-sm text-zinc-500">Loading chats…</p>;
  }

  if (error) {
    return <p className="px-1 text-sm text-red-600">{error}</p>;
  }

  if (!items || items.length === 0) {
    return <p className="px-1 text-sm text-zinc-500">No chats yet</p>;
  }

  return (
    <ul className="flex flex-col">
      {items.map(({ conversation, user }) => {
        const isActive = conversation.id === activeId;
        return (
          <li key={conversation.id}>
            <button
              type="button"
              // a deleted user can't be opened: selectUser needs a user
              onClick={() => user && onSelect(user)}
              disabled={!user}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left disabled:cursor-default ${
                isActive ? 'bg-zinc-100' : 'hover:bg-zinc-100'
              }`}
            >
              {user ? (
                <UserLabel user={user} />
              ) : (
                <span className="text-sm text-zinc-500 italic">
                  Deleted user
                </span>
              )}

              {/* null until the first message is saved */}
              {conversation.lastMessageAt && (
                <span className="shrink-0 text-xs text-zinc-400">
                  {formatWhen(conversation.lastMessageAt)}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
