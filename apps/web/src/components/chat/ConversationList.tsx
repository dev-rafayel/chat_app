import type { ConversationListProps } from './types';
import { nameOf } from '@/lib/users';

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
  isOnline,
  filtered,
}: ConversationListProps) {
  if (loading) {
    return <p className="px-1 text-sm text-zinc-500">Loading chats…</p>;
  }

  if (error) {
    return <p className="px-1 text-sm text-red-600">{error}</p>;
  }

  if (!items || items.length === 0) {
    return (
      <p className="px-1 text-sm text-zinc-500">
        {filtered ? 'No chats match your search' : 'No chats yet'}
      </p>
    );
  }

  return (
    <ul className="flex flex-col">
      {items.map(({ conversation, user }) => {
        const isActive = conversation.id === activeId;
        const unread = conversation.unreadCount;
        return (
          <li key={conversation.id}>
            <button
              type="button"
              // a deleted user can't be opened: selectUser needs a user
              onClick={() => user && onSelect(user)}
              disabled={!user}
              className={`flex w-full items-start justify-between gap-2 rounded-md px-3 py-2 text-left disabled:cursor-default ${
                isActive ? 'bg-zinc-100' : 'hover:bg-zinc-100'
              }`}
            >
              {/* min-w-0: lets this column shrink, so a long preview is
                  cut with "…" instead of pushing the time out of the row */}
              <span className="flex min-w-0 flex-1 flex-col">
                {user ? (
                  // only the name here: the preview line takes the @username's place
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`truncate text-sm ${unread > 0 ? 'font-bold' : 'font-semibold'}`}
                    >
                      {nameOf(user)}
                    </span>
                    {isOnline(user.id) && (
                      <span
                        aria-label="online"
                        className="h-2 w-2 shrink-0 rounded-full bg-green-500"
                      />
                    )}
                  </span>
                ) : (
                  <span className="text-sm text-zinc-500 italic">
                    Deleted user
                  </span>
                )}
                {conversation.lastMessage && (
                  <span
                    className={`mt-0.5 truncate text-xs ${unread > 0 ? 'font-medium text-zinc-900' : 'text-zinc-500'}`}
                  >
                    {conversation.lastMessage.body}
                  </span>
                )}
              </span>

              {/* time on top, unread badge under it */}
              <span className="flex shrink-0 flex-col items-end gap-1">
                {/* null until the first message is saved */}
                {conversation.lastMessageAt && (
                  <span className="text-xs text-zinc-400">
                    {formatWhen(conversation.lastMessageAt)}
                  </span>
                )}
                {unread > 0 && (
                  <span
                    aria-label={`${unread > 9 ? 'more than 9' : unread} unread`}
                    className="min-w-5 rounded-full bg-zinc-900 px-1.5 text-center text-xs leading-5 font-medium text-white"
                  >
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
