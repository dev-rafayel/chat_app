import { useEffect, useRef } from 'react';
import { usePresence } from '@/lib/stores/presence';
import type { ConversationItem } from '@/lib/types';
import type { ConversationListProps } from './types';
import { PREFETCH_HOVER_MS } from './constants';
import { MESSAGE_UNAVAILABLE_TEXT } from '@/constants';
import { groupLineText } from '@/lib/messages/messages';
import { ConversationListSkeleton } from './ConversationListSkeleton';
import { nameOf, nameOrSomeone } from '@/lib/users';
import { BellIcon } from '../icons/BellIcon';
import { Avatar } from '../common/Avatar';

// today: "14:05"; earlier: "Dec 3"
function formatWhen(iso: string) {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// Only displays rows: the data comes from the conversations store, through Sidebar.
export function ConversationList({
  items,
  loading,
  error,
  activeId,
  onSelect,
  onPrefetch,
  emptyText,
  people,
  myId,
}: ConversationListProps) {
  const { isOnline } = usePresence();
  // Hover = "probably about to open it": after the pointer rests on a row
  // for PREFETCH_HOVER_MS, its messages are fetched. Leaving earlier cancels,
  // so moving across the list doesn't fetch every chat on the way
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  function prefetchSoon(item: ConversationItem) {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(
      () => onPrefetch?.(item),
      PREFETCH_HOVER_MS,
    );
  }

  // a group's preview says who wrote it: "You: hi", "Ann: hi"
  function previewOf({ conversation }: ConversationItem): string | null {
    const last = conversation.lastMessage;
    if (!last) return null;
    // the author deleted their account: no "Name:" (they're gone)
    if (last.unavailable) return MESSAGE_UNAVAILABLE_TEXT;
    if (last.kind !== 'text') {
      return groupLineText(last, myId, (id) => nameOrSomeone(people.get(id)));
    }
    if (conversation.type === 'direct') return last.body;
    if (last.authorId === myId) return `You: ${last.body}`;
    const author = people.get(last.authorId);
    return author ? `${nameOf(author)}: ${last.body}` : last.body;
  }

  if (loading) {
    return <ConversationListSkeleton />;
  }

  if (error) {
    return <p className="px-1 text-sm text-red-600">{error}</p>;
  }

  if (!items || items.length === 0) {
    return <p className="px-1 text-sm text-zinc-500">{emptyText}</p>;
  }

  return (
    <ul className="flex flex-col">
      {items.map((item) => {
        const { conversation, user } = item;
        const isGroup = conversation.type === 'group';
        const isActive = conversation.id === activeId;
        const unread = conversation.unreadCount;
        const preview = previewOf(item);
        // a deleted user's direct chat can't be opened (selectUser needs a user)
        const canOpen = isGroup || !!user;
        return (
          <li key={conversation.id}>
            <button
              type="button"
              onClick={() => canOpen && onSelect(item)}
              onMouseEnter={() => canOpen && prefetchSoon(item)}
              onMouseLeave={() => clearTimeout(hoverTimer.current)}
              // keyboard and touch: no hover to wait for, fetch right away
              onFocus={() => canOpen && onPrefetch?.(item)}
              onTouchStart={() => canOpen && onPrefetch?.(item)}
              disabled={!canOpen}
              // 72 px tall: the 54 px avatar + 9 px above and below
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-[9px] text-left disabled:cursor-default ${
                isActive ? 'bg-zinc-100' : 'hover:bg-zinc-100'
              }`}
            >
              {isGroup ? (
                <Avatar
                  name={conversation.title}
                  size="md"
                  group
                  src={conversation.avatarUrl}
                />
              ) : (
                <Avatar
                  name={user ? nameOf(user) : '?'}
                  size="md"
                  src={user?.avatarUrl}
                  online={!!user && isOnline(user.id)}
                />
              )}
              {/* min-w-0: lets this column shrink, so a long preview is
                  cut with "…" instead of pushing the time out of the row */}
              <span className="flex min-w-0 flex-1 flex-col">
                {isGroup || user ? (
                  // only the name here: the preview line takes the @username's place
                  <span
                    className={`truncate text-sm ${unread > 0 ? 'font-bold' : 'font-semibold'}`}
                  >
                    {isGroup ? conversation.title : nameOf(user!)}
                  </span>
                ) : (
                  <span className="text-sm text-zinc-500 italic">
                    Deleted user
                  </span>
                )}
                {preview !== null ? (
                  <span
                    className={`mt-0.5 truncate text-xs ${unread > 0 ? 'font-medium text-zinc-900' : 'text-zinc-500'}`}
                  >
                    {preview}
                  </span>
                ) : (
                  isGroup && (
                    // a new group, nothing said yet
                    <span className="mt-0.5 truncate text-xs text-zinc-400">
                      {conversation.memberIds.length} members
                    </span>
                  )
                )}
              </span>

              {/* time on top, unread badge under it */}
              <span className="flex shrink-0 flex-col items-end gap-1">
                {/* null until the first message is saved */}
                {conversation.lastMessageAt && (
                  <span className="flex items-center gap-1 text-xs text-zinc-400">
                    {conversation.muted && (
                      <span aria-label="muted" title="Muted">
                        <BellIcon off className="h-3 w-3" />
                      </span>
                    )}
                    {formatWhen(conversation.lastMessageAt)}
                  </span>
                )}
                {/* muted: grey, it doesn't ask for attention */}
                {unread > 0 && (
                  <span
                    aria-label={`${unread > 9 ? 'more than 9' : unread} unread`}
                    className={`min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-medium text-white ${
                      conversation.muted ? 'bg-zinc-400' : 'bg-zinc-900'
                    }`}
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
