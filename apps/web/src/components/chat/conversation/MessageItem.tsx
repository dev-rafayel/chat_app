import { groupLineText } from '@/lib/messages/messages';
import { emojiOnlySize } from '@/lib/emoji/emojiOnly';
import type { MessageItemProps } from './types';
import { MESSAGE_REJECTED_TEXT } from './constants';
import { MessageText, Quote } from './MessageText';
import { ReactionChips, ReactionPicker } from './MessageReactions';

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// One row of the message list: a bubble with its reactions, time and
// actions (Reply · Pin · Edit · Delete), or a group's line ("X added Y")
export function MessageItem({
  message: m,
  prev,
  myId,
  onRetry,
  onStartEdit,
  editingId,
  onDelete,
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
}: MessageItemProps) {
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
  const showAuthor =
    !!authorName &&
    !mine &&
    (prev?.authorId !== m.authorId || prev.kind !== 'text');
  // nothing to answer in "Message unavailable"
  const canReply = !readOnly && m.status === 'sent' && !!m.id && !m.unavailable;
  const canChange = canReply && mine;
  // only emoji: no bubble, and bigger the fewer there are
  const bigEmoji = emojiOnlySize(m.body);
  return (
    <li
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
                    if (window.confirm('Delete this message for everyone?')) {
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
}
