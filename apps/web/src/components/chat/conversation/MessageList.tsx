import { useMessageScroll } from '@/lib/hooks/conversation/useMessageScroll';
import { MessageListSkeleton } from './MessageListSkeleton';
import { MessageItem } from './MessageItem';
import type { MessageListProps } from './types';

// The open chat's messages, oldest at the top. Scrolling (to the bottom,
// to a focused message, loading older ones) is useMessageScroll; each row
// is a MessageItem
export function MessageList({
  messages,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  focusId,
  onFocused,
  loading = false,
  ...rowProps // the rest is for every MessageItem
}: MessageListProps) {
  const { listRef, bottomRef, onScroll, requestOlder } = useMessageScroll({
    messages,
    hasOlder,
    loadingOlder,
    onLoadOlder,
    focusId,
    onFocused,
  });

  // still loading: not "No messages yet" (that would be a lie for a moment)
  if (loading && messages.length === 0) {
    return <MessageListSkeleton />;
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
        No messages yet
      </div>
    );
  }

  return (
    // min-h-0: lets this flex child shrink and scroll instead of growing
    // past the screen and pushing the composer down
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
        <li className="self-center text-xs text-zinc-500">
          {loadingOlder ? (
            'Loading older messages…'
          ) : (
            <button type="button" onClick={requestOlder} className="underline">
              Load older messages
            </button>
          )}
        </li>
      )}
      {messages.map((m, i) => (
        // clientMsgId, not id: a pending bubble has no server id yet, and
        // keeping the same key stops React re-creating it when it's confirmed
        <MessageItem
          key={m.clientMsgId}
          {...rowProps}
          message={m}
          prev={messages[i - 1]}
        />
      ))}
      <li ref={bottomRef} aria-hidden="true" />
    </ul>
  );
}
