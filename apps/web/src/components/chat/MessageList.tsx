import { useLayoutEffect, useRef } from 'react';
import { groupLineText } from '@/lib/messages';
import { MessageListSkeleton } from './MessageListSkeleton';
import type { MessageListProps, MessageTextProps, QuoteProps } from './types';
import { splitMentions } from '@/lib/mentions';
import { splitMatches } from '@/lib/search';
import { ReactionChips, ReactionPicker } from './MessageReactions';
import { LOAD_OLDER_AT, MESSAGE_REJECTED_TEXT } from '@/constants';
import { emojiOnlySize } from '@/lib/emojiOnly';

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MessageList({
  messages,
  myId,
  onRetry,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  onStartEdit,
  editingId,
  onDelete,
  focusId,
  onFocused,
  highlight,
  onReact,
  onReply,
  pinnedIds,
  onPin,
  onUnpin,
  onOpenQuote,
  personName,
  usernameOf,
  authorName,
  readOnly = false,
  loading = false,
}: MessageListProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const bottomRef = useRef<HTMLLIElement>(null);

  // first/last message as of the previous render: tells "older ones were
  // added at the top" apart from "a new one arrived at the bottom"
  const edges = useRef<{ first?: string; last?: string }>({});
  // scroll size just before asking for older messages, to restore the position
  const beforeLoad = useRef<{ height: number; top: number } | null>(null);

  function requestOlder() {
    const list = listRef.current;
    if (!list || !hasOlder || loadingOlder) return;
    beforeLoad.current = { height: list.scrollHeight, top: list.scrollTop };
    onLoadOlder();
  }

  function handleScroll() {
    if ((listRef.current?.scrollTop ?? Infinity) < LOAD_OLDER_AT)
      requestOlder();
  }

  // Layout effect: runs after the DOM updates but BEFORE the browser paints,
  // so the jump correction below is never visible.
  useLayoutEffect(() => {
    const list = listRef.current;
    const first = messages[0]?.clientMsgId;
    const last = messages[messages.length - 1]?.clientMsgId;
    const prev = edges.current;
    edges.current = { first, last };

    // older messages were put on top: everything below moved down by the
    // height they added; scroll by the same amount so the view stays put
    if (list && beforeLoad.current && first !== prev.first) {
      const { height, top } = beforeLoad.current;
      list.scrollTop = list.scrollHeight - height + top;
      beforeLoad.current = null;
      return;
    }

    // a new message at the bottom (sent, received, or a chat just opened)
    if (last !== prev.last) {
      bottomRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [messages]);

  // Jump to one message (opened from Activity or a pop-up). Declared after
  // the effect above, so it runs after it and wins over "scroll to bottom".
  // Not in the loaded pages yet: load older ones until it is, or until the
  // start of the chat (then it's gone: just stop).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!focusId || !list) return; // nothing to do, or still loading the chat

    const target = list.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(focusId)}"]`,
    );
    if (target) {
      target.scrollIntoView({ block: 'center' });
      // flash it: a CSS animation on the DOM node, no React state needed
      const bubble = target.firstElementChild;
      bubble?.classList.remove('message-flash');
      void (bubble as HTMLElement | null)?.offsetWidth; // restart if repeated
      bubble?.classList.add('message-flash');
      onFocused?.();
    } else if (hasOlder) {
      if (!loadingOlder) onLoadOlder(); // the next page may have it
    } else {
      onFocused?.(); // whole chat loaded and it's not there: give up
    }
  }, [messages, focusId, hasOlder, loadingOlder, onLoadOlder, onFocused]);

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
      onScroll={handleScroll}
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
      {messages.map((m, i) => {
        // a group's line ("X added Y", "X left", …): small and centered, no
        // bubble or actions
        if (m.kind !== 'text') {
          const text = groupLineText(m, myId, authorName ?? personName);
          // "Ann pinned “…”": clicking it scrolls to the pinned message
          const pinned =
            m.kind === 'message_pinned' && m.replyTo && !m.replyTo.deleted
              ? m.replyTo.id
              : null;
          return (
            <li
              key={m.clientMsgId}
              data-message-id={m.id}
              className="self-center px-3 py-1 text-center text-xs text-zinc-500"
            >
              {pinned ? (
                <button
                  type="button"
                  onClick={() => onOpenQuote(pinned)}
                  className="cursor-pointer hover:underline"
                >
                  {text}
                </button>
              ) : (
                text
              )}
            </li>
          );
        }
        const mine = m.authorId === myId;
        // groups: who wrote it, above the first of someone's messages in a
        // row (a line like "X added Y" in between starts a new row)
        const prev = messages[i - 1];
        const showAuthor =
          !!authorName &&
          !mine &&
          (prev?.authorId !== m.authorId || prev.kind !== 'text');
        // nothing to answer in "Message unavailable"
        const canReply =
          !readOnly && m.status === 'sent' && !!m.id && !m.unavailable;
        const canChange = canReply && mine;
        // only emoji: no bubble, and bigger the fewer there are
        const bigEmoji = emojiOnlySize(m.body);
        return (
          // clientMsgId, not id: a pending bubble has no server id yet,
          // and keeping the same key stops React re-creating it when it's confirmed
          <li
            key={m.clientMsgId}
            data-message-id={m.id}
            className={`group flex max-w-[80%] flex-col ${mine ? 'items-end self-end' : 'items-start self-start'}`}
          >
            {showAuthor && (
              <span className="mb-0.5 px-1 text-xs font-medium text-zinc-500">
                {authorName(m.authorId)}
              </span>
            )}
            {/* the bubble, with the reaction button beside it (on the inner side) */}
            <div
              className={`flex max-w-full items-center gap-1 ${mine ? 'flex-row-reverse' : ''}`}
            >
              {/* relative: the reaction badges hang off this bubble's bottom
                  edge; the margin makes room for them below */}
              <div
                className={`relative min-w-0 ${m.reactions.length > 0 ? 'mb-4' : ''}`}
              >
                <div
                  className={`max-w-[calc(58ch+1.5rem)] whitespace-pre-wrap wrap-anywhere rounded-2xl ${
                    bigEmoji
                      ? `px-0.5 leading-[1.15] ${bigEmoji}`
                      : `px-3 py-2 text-sm ${
                          mine
                            ? 'bg-zinc-900 text-white'
                            : m.unavailable // a deleted account's: grey
                              ? 'bg-white italic text-zinc-400 ring-1 ring-zinc-200'
                              : 'bg-white text-zinc-900 ring-1 ring-zinc-200'
                        }`
                  } ${m.status === 'sending' ? 'opacity-60' : ''} ${
                    m.id && m.id === editingId ? 'ring-2 ring-blue-400' : ''
                  }`}
                >
                  {m.replyTo && (
                    <Quote
                      quote={m.replyTo}
                      onMine={mine && !bigEmoji}
                      personName={personName}
                      onOpen={onOpenQuote}
                    />
                  )}
                  <MessageText
                    body={m.body}
                    highlight={highlight}
                    mentionIds={m.mentionIds}
                    myId={myId}
                    onDark={mine && !bigEmoji}
                    usernameOf={usernameOf}
                  />
                </div>
                <ReactionChips
                  message={m}
                  myId={myId}
                  mine={mine}
                  onReact={onReact}
                  readOnly={readOnly}
                />
              </div>
              {/* no id = not saved yet (sending / failed): nothing to react to */}
              {m.id && !readOnly && (
                <ReactionPicker message={m} mine={mine} onReact={onReact} />
              )}
            </div>

            <span className="mt-0.5 text-xs text-zinc-400">
              {m.status === 'sending' && 'Sending…'}
              {m.status === 'sent' && formatTime(m.createdAt)}
              {m.status === 'sent' && m.editedAt && ' · edited'}
              {canReply && (
                // shown on hover (and keyboard focus) of this message
                <span className="opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                  {' · '}
                  <button
                    type="button"
                    onClick={() => onReply(m)}
                    className="cursor-pointer underline"
                  >
                    Reply
                  </button>
                  {' · '}
                  {pinnedIds.has(m.id!) ? (
                    <button
                      type="button"
                      onClick={() => onUnpin(m.id!)}
                      className="cursor-pointer underline"
                    >
                      Unpin
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPin(m.id!)}
                      className="cursor-pointer underline"
                    >
                      Pin
                    </button>
                  )}
                  {canChange && (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={() => onStartEdit({ id: m.id!, body: m.body })}
                        className="cursor-pointer underline"
                      >
                        Edit
                      </button>
                      {' · '}
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm('Delete this message for everyone?')
                          ) {
                            onDelete(m.id!);
                          }
                        }}
                        className="cursor-pointer text-red-600 underline"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </span>
              )}
              {m.status === 'rejected' && (
                <span className="text-red-600">{MESSAGE_REJECTED_TEXT}</span>
              )}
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

// The message a reply answers, at the top of its bubble. Clicking it
// scrolls there; a deleted one only says so
function Quote({ quote, onMine, personName, onOpen }: QuoteProps) {
  const box = `mb-1 block w-full rounded-md border-l-2 px-2 py-1 text-left text-xs leading-snug ${
    onMine ? 'border-white/60 bg-white/10' : 'border-zinc-400 bg-zinc-100'
  }`;
  if (quote.deleted) {
    return <span className={`${box} italic opacity-70`}>Deleted message</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(quote.id)}
      className={`${box} cursor-pointer`}
    >
      <span className="block font-medium">{personName(quote.authorId)}</span>
      <span className="line-clamp-2 opacity-80">{quote.body}</span>
    </button>
  );
}

// The text, with the people it @mentions highlighted (yours stands out).
// Only ids the server confirmed: "@someone" typed by hand stays plain
// While searching, the text searched for is marked in yellow too
function MessageText({
  body,
  highlight,
  mentionIds,
  myId,
  onDark,
  usernameOf,
}: MessageTextProps) {
  if (!highlight && (!mentionIds?.length || !usernameOf)) return body;

  const usernames = new Set(
    (usernameOf ? (mentionIds ?? []) : []).flatMap(
      (id) => usernameOf?.(id)?.toLowerCase() ?? [],
    ),
  );
  const mine = usernameOf?.(myId)?.toLowerCase();
  return splitMentions(body, usernames).map((piece, i) =>
    piece.username ? (
      <span
        key={i}
        className={
          piece.username === mine
            ? 'rounded bg-amber-100 px-0.5 font-medium text-amber-900'
            : onDark
              ? 'font-semibold text-sky-300'
              : 'font-medium text-sky-700'
        }
      >
        {piece.text}
      </span>
    ) : (
      splitMatches(piece.text, highlight ?? '').map((part, j) =>
        part.match ? (
          <mark
            key={`${i}-${j}`}
            className="rounded-sm bg-yellow-200 px-px text-zinc-900"
          >
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )
    ),
  );
}
