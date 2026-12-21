import { useEffect, useRef, useState } from 'react';
import { usePresence } from '@/lib/stores/presence';
import { useLongPress } from '@/lib/hooks/common/useLongPress';
import type { ConversationItem } from '@/lib/types';
import type { ChatConfirm, ConversationListProps } from './types';
import { PREFETCH_HOVER_MS } from './constants';
import { MESSAGE_UNAVAILABLE_TEXT } from '@/constants';
import { groupLineText } from '@/lib/messages/messages';
import { ConversationListSkeleton } from './ConversationListSkeleton';
import { LoadError } from '@/components/ui/LoadError';
import { refreshConversations } from '@/lib/stores/conversations';
import { nameOf, nameOrSomeone } from '@/lib/users';
import { BellIcon } from '../icons/BellIcon';
import { Avatar } from '../common/Avatar';
import { CheckIcon, PinIcon } from '../icons/LineIcons';
import { ChatConfirmDialog, ChatMenu } from './ChatMenu';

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
  selectedIds,
  onToggleSelect,
}: ConversationListProps) {
  // select mode: a click picks the row (any chat, even a deleted user's);
  // no menu, no prefetching
  const selecting = selectedIds !== undefined;
  // phones: a long-press on a row opens its menu (no right-click there)
  const longPress = useLongPress();
  const { isOnline } = usePresence();
  // the open chat menu (which chat, where) and the dialog it asked for. One
  // at a time; by id, so they show the chat as it is now (and go away if it
  // leaves the list)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(
    null,
  );
  const [confirm, setConfirm] = useState<{
    id: string;
    kind: ChatConfirm;
  } | null>(null);
  const find = (id: string | undefined) =>
    items?.find((i) => i.conversation.id === id);
  const menuItem = find(menu?.id);
  const confirmItem = find(confirm?.id);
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

  // nothing to show yet: say so, with Try again. (A failed refresh of a
  // list that's already shown keeps it: what's there is still useful)
  if (error && !items) {
    return <LoadError title={error} onRetry={refreshConversations} compact />;
  }

  if (!items || items.length === 0) {
    return <p className="px-1 text-sm text-muted">{emptyText}</p>;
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
        const picked = selectedIds?.has(conversation.id) ?? false;
        // long-press → this row's menu (not while selecting)
        const press = selecting
          ? null
          : longPress.bind((x, y) => setMenu({ id: conversation.id, x, y }));
        return (
          <li key={conversation.id}>
            <button
              type="button"
              onClick={() =>
                selecting
                  ? onToggleSelect?.(conversation.id)
                  : canOpen && onSelect(item)
              }
              onMouseEnter={() => !selecting && canOpen && prefetchSoon(item)}
              onMouseLeave={() => clearTimeout(hoverTimer.current)}
              // keyboard and touch: no hover to wait for, fetch right away
              onFocus={() => !selecting && canOpen && onPrefetch?.(item)}
              {...press}
              // touch: start the long-press, and fetch right away (no hover)
              onTouchStart={(e) => {
                press?.onTouchStart(e);
                if (!selecting && canOpen) onPrefetch?.(item);
              }}
              // not `disabled`: that also blocks right-click, and the menu
              // is how a deleted user's chat gets deleted
              aria-disabled={!selecting && !canOpen}
              aria-pressed={selecting ? picked : undefined}
              onContextMenu={(e) => {
                if (longPress.handled(e)) return;
                e.preventDefault();
                if (selecting) return;
                // from the keyboard (menu key, Shift+F10): no mouse position,
                // open at the row's middle
                const r = e.currentTarget.getBoundingClientRect();
                const fromKeyboard = e.clientX === 0 && e.clientY === 0;
                setMenu({
                  id: conversation.id,
                  x: fromKeyboard ? r.left + r.width / 2 : e.clientX,
                  y: fromKeyboard ? r.top + r.height / 2 : e.clientY,
                });
              }}
              // 72 px tall: the 54 px avatar + 9 px above and below
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-[9px] text-left aria-disabled:cursor-default ${
                (selecting ? picked : isActive) ? 'bg-fill' : 'hover:bg-fill'
              } ${selecting ? 'cursor-pointer' : ''}`}
            >
              {selecting && (
                // the round checkbox: green with a check when picked
                <span
                  aria-hidden="true"
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-white transition-colors ${
                    picked ? 'bg-accent' : 'ring-2 ring-line-strong'
                  }`}
                >
                  {picked && <CheckIcon className="size-3.5" />}
                </span>
              )}
              {isGroup ? (
                <Avatar
                  id={conversation.id}
                  name={conversation.title}
                  size="md"
                  group
                  src={conversation.avatarUrl}
                />
              ) : (
                <Avatar
                  id={user?.id ?? conversation.id}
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
                  <span className="text-sm text-muted italic">
                    Deleted user
                  </span>
                )}
                {preview !== null ? (
                  <span
                    className={`mt-0.5 truncate text-xs ${unread > 0 ? 'font-medium text-fg' : 'text-muted'}`}
                  >
                    {preview}
                  </span>
                ) : (
                  isGroup && (
                    // a new group, nothing said yet
                    <span className="mt-0.5 truncate text-xs text-faint">
                      {conversation.memberIds.length} members
                    </span>
                  )
                )}
              </span>

              {/* time on top, unread badge under it */}
              <span className="flex shrink-0 flex-col items-end gap-1">
                {/* null until the first message is saved */}
                {conversation.lastMessageAt && (
                  <span className="flex items-center gap-1 text-xs text-faint">
                    {conversation.muted && (
                      <span aria-label="muted" title="Muted">
                        <BellIcon off className="h-3 w-3" />
                      </span>
                    )}
                    {formatWhen(conversation.lastMessageAt)}
                  </span>
                )}
                {/* muted: grey, it doesn't ask for attention. Pinned and
                    nothing unread: the pin in its place */}
                {unread === 0 && conversation.pinnedAt && (
                  <span
                    aria-label="pinned"
                    title="Pinned"
                    className="text-faint"
                  >
                    <PinIcon className="size-4" />
                  </span>
                )}
                {unread > 0 && (
                  <span
                    aria-label={`${unread > 9 ? 'more than 9' : unread} unread`}
                    className={`min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-medium text-white ${
                      conversation.muted ? 'bg-faint' : 'bg-accent'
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
      {menu && menuItem && (
        <ChatMenu
          item={menuItem}
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          onAskConfirm={(kind) => setConfirm({ id: menu.id, kind })}
        />
      )}
      {confirm && confirmItem && (
        <ChatConfirmDialog
          item={confirmItem}
          kind={confirm.kind}
          onClose={() => setConfirm(null)}
        />
      )}
    </ul>
  );
}
