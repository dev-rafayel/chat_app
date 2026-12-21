import { Fragment, useState } from 'react';
import { dayLabel, sameDay } from '@/lib/messages/dayLabel';
import { useMessageScroll } from '@/lib/hooks/conversation/useMessageScroll';
import { MessageListSkeleton } from './MessageListSkeleton';
import { LoadError } from '@/components/ui/LoadError';
import { MESSAGES_LOAD_ERROR_TITLE } from './constants';
import { MessageItem } from './MessageItem';
import { MessageMenu } from './MessageMenu';
import { DeleteMessageDialog } from './DeleteMessageDialog';
import type { MessageListProps } from './types';

// The open chat's messages, oldest at the top. Scrolling (to the bottom,
// to a focused message, loading older ones) is useMessageScroll; each row
// is a MessageItem, with the day ("Today", "Yesterday") above the first
// message of each day. Scrolled up: a ↓ button back to the latest, with how
// many arrived meanwhile. One message menu at a time: which message and
// where is kept here
export function MessageList({
  messages,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  focusId,
  onFocused,
  loading = false,
  failed = false,
  onRetryLoad,
  // the menu's actions
  onReply,
  onPin,
  onUnpin,
  pinnedIds,
  onStartEdit,
  onDelete,
  partnerName,
  selectedIds,
  onStartSelect,
  ...rowProps // the rest is for every MessageItem
}: MessageListProps) {
  // the open menu: its message (by clientMsgId) and where it was opened
  const [menu, setMenu] = useState<{
    clientMsgId: string;
    x: number;
    y: number;
  } | null>(null);
  // the message whose "Delete message?" dialog is open (its clientMsgId)
  const [deleting, setDeleting] = useState<string | null>(null);
  const {
    listRef,
    bottomRef,
    onScroll,
    requestOlder,
    away,
    unseen,
    jumpToLatest,
  } = useMessageScroll({
    messages,
    hasOlder,
    loadingOlder,
    onLoadOlder,
    focusId,
    onFocused,
  });

  // looked up each render, so it shows the message as it is now (a new
  // reaction, pinned meanwhile); deleted meanwhile: the menu goes away
  const menuMessage = menu
    ? messages.find((m) => m.clientMsgId === menu.clientMsgId)
    : undefined;
  const deletingMessage = deleting
    ? messages.find((m) => m.clientMsgId === deleting)
    : undefined;

  // still loading: not "No messages yet" (that would be a lie for a moment)
  if (loading && messages.length === 0) {
    return <MessageListSkeleton />;
  }

  // couldn't load: say so (not "No messages yet") and offer Try again
  if (failed && messages.length === 0 && onRetryLoad) {
    return (
      <LoadError title={MESSAGES_LOAD_ERROR_TITLE} onRetry={onRetryLoad} />
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted">
        No messages yet
      </div>
    );
  }

  return (
    // relative: the ↓ button floats over the list's bottom-right corner
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* min-h-0: lets this flex child shrink and scroll instead of growing
        past the screen and pushing the composer down */}
      <ul
        ref={listRef}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-6 py-4"
      >
        {/* spacer: its auto top margin takes all the free space above the
          messages, so they sit at the bottom. Once they overflow, the margin
          is 0 and scrolling works normally (justify-end would break scrolling) */}
        <li aria-hidden="true" className="mt-auto" />

        {/* top of the history: loads automatically when scrolled near; the
          button is for keyboards, and for a short chat that can't scroll */}
        {(hasOlder || loadingOlder) && (
          <li className="self-center text-xs text-muted">
            {loadingOlder ? (
              'Loading older messages…'
            ) : (
              <button
                type="button"
                onClick={requestOlder}
                className="underline"
              >
                Load older messages
              </button>
            )}
          </li>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          // the first message of a day: the day above it
          const newDay = !prev || !sameDay(prev.createdAt, m.createdAt);
          return (
            // clientMsgId, not id: a pending bubble has no server id yet, and
            // keeping the same key stops React re-creating it when it's confirmed
            <Fragment key={m.clientMsgId}>
              {newDay && (
                <li className="sticky top-0 z-10 flex justify-center py-1">
                  <span className="rounded-full bg-surface/90 px-3 py-1 text-xs font-medium text-secondary shadow-sm ring-1 ring-line backdrop-blur">
                    {dayLabel(m.createdAt)}
                  </span>
                </li>
              )}
              <MessageItem
                {...rowProps}
                message={m}
                // a new day starts a new run: the author's name shows again
                prev={newDay ? undefined : prev}
                selected={selectedIds && (m.id ? selectedIds.has(m.id) : false)}
                onOpenMenu={(message, x, y) =>
                  setMenu({ clientMsgId: message.clientMsgId, x, y })
                }
              />
            </Fragment>
          );
        })}
        <li ref={bottomRef} aria-hidden="true" />
        {menu && menuMessage?.id && (
          <MessageMenu
            message={menuMessage}
            myId={rowProps.myId}
            x={menu.x}
            y={menu.y}
            pinned={pinnedIds.has(menuMessage.id)}
            canChange={menuMessage.authorId === rowProps.myId}
            onClose={() => setMenu(null)}
            onReact={rowProps.onReact}
            onReply={onReply}
            onPin={onPin}
            onUnpin={onUnpin}
            onStartEdit={onStartEdit}
            onAskDelete={() => setDeleting(menuMessage.clientMsgId)}
            onStartSelect={() => onStartSelect(menuMessage)}
          />
        )}
        {/* deleted meanwhile (another tab, or by its author): it closes */}
        {deletingMessage?.id && (
          <DeleteMessageDialog
            count={1}
            mine={deletingMessage.authorId === rowProps.myId}
            partnerName={partnerName}
            onDelete={(scope) => {
              setDeleting(null);
              onDelete(deletingMessage.id!, scope);
            }}
            onClose={() => setDeleting(null)}
          />
        )}
      </ul>
      {away && (
        <button
          type="button"
          onClick={jumpToLatest}
          aria-label={
            unseen > 0 ? `Jump to latest, ${unseen} new` : 'Jump to latest'
          }
          className="modal-in absolute right-5 bottom-4 flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface text-secondary shadow-lg ring-1 ring-line hover:text-fg"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
          {unseen > 0 && (
            <span className="absolute -top-1.5 -right-1 min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 font-medium text-white">
              {unseen > 99 ? '99+' : unseen}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
