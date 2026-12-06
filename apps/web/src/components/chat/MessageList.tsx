import { useEffect, useRef } from 'react';
import type { MessageListProps } from './types';

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessageList({ messages, myId, onRetry }: MessageListProps) {
  const bottomRef = useRef<HTMLLIElement>(null);

  // keep the newest message in view whenever one is added
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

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
    <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-6 py-4">
      {/* spacer: its auto top margin takes all the free space above the
          messages, so they sit at the bottom. Once they overflow, the margin
          is 0 and scrolling works normally (justify-end would break scrolling) */}
      <li aria-hidden="true" className="mt-auto" />
      {messages.map((m) => {
        const mine = m.authorId === myId;
        return (
          // clientMsgId, not id: a pending bubble has no server id yet,
          // and keeping the same key stops React re-creating it when it's confirmed
          <li
            key={m.clientMsgId}
            className={`flex max-w-[70%] flex-col ${mine ? 'items-end self-end' : 'items-start self-start'}`}
          >
            <div
              className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                mine ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-900 ring-1 ring-zinc-200'
              } ${m.status === 'sending' ? 'opacity-60' : ''}`}
            >
              {m.body}
            </div>

            <span className="mt-0.5 text-xs text-zinc-400">
              {m.status === 'sending' && 'Sending…'}
              {m.status === 'sent' && formatTime(m.createdAt)}
              {m.status === 'failed' && (
                <>
                  <span className="text-red-600">Not sent · </span>
                  <button
                    type="button"
                    onClick={() => onRetry(m.clientMsgId)}
                    className="font-medium text-red-600 underline"
                  >
                    Retry
                  </button>
                </>
              )}
            </span>
          </li>
        );
      })}
      <li ref={bottomRef} aria-hidden="true" />
    </ul>
  );
}
