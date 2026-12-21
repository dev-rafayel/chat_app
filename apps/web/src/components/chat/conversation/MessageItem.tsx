import { groupLineText } from '@/lib/messages/messages';
import { useLongPress } from '@/lib/hooks/common/useLongPress';
import { emojiOnlySize } from '@/lib/emoji/emojiOnly';
import type { MessageItemProps } from './types';
import { MESSAGE_REJECTED_TEXT, MESSAGE_UNAVAILABLE_REASON } from './constants';
import { MESSAGE_UNAVAILABLE_TEXT } from '@/constants';
import { MessageText, Quote } from './MessageText';
import { ReactionChips } from './MessageReactions';
import { CheckIcon, ClockIcon } from '../icons/LineIcons';

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// One row of the message list: a bubble with its reactions and time, or a
// group's line ("X added Y"). Right-click (or Enter, or a long-press on
// Android) on a bubble opens the message menu (MessageMenu, via onOpenMenu).
// Select mode (`selected` given): a round checkbox on the left, and a click
// anywhere on the row selects / unselects it (nothing inside reacts)
export function MessageItem({
  message: m,
  prev,
  myId,
  onRetry,
  editingId,
  highlight,
  onReact,
  onOpenQuote,
  onOpenMenu,
  selected,
  onToggleSelect,
  personName,
  usernameOf,
  authorName,
  readOnly = false,
}: MessageItemProps) {
  // phones: a long-press opens the menu (no right-click there). Up here:
  // a hook can't come after the group-line return below
  const longPress = useLongPress();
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
        className="self-center px-3 py-1 text-center text-xs text-muted"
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
  // the menu: saved messages only (nothing to answer in "Message
  // unavailable"; removed from the group: read-only)
  const canAct = !readOnly && m.status === 'sent' && !!m.id && !m.unavailable;
  const selecting = selected !== undefined;
  const hasMenu = canAct && !selecting; // select mode: clicks select instead
  // only emoji: no bubble, and bigger the fewer there are
  const bigEmoji = emojiOnlySize(m.body);
  // time (+ "edited", + ✓ / clock on mine) in the bubble's bottom-right
  // corner. Only emoji (no bubble), failed and rejected: below instead
  const inBubble = !bigEmoji && (m.status === 'sent' || m.status === 'sending');
  const meta = (
    <>
      {m.status === 'sent' && m.editedAt && 'edited '}
      {formatTime(m.createdAt)}
      {mine &&
        (m.status === 'sending' ? (
          <ClockIcon className="size-3.5" />
        ) : (
          <CheckIcon className="size-3.5" />
        ))}
    </>
  );
  const metaClass = 'inline-flex items-center gap-1 text-[11px] leading-none';
  const row = (
    <>
      {showAuthor && (
        <span className="mb-0.5 px-1 text-xs font-medium text-muted">
          {authorName(m.authorId)}
        </span>
      )}
      {/* relative: the reaction badges hang off this bubble's bottom
          edge; the margin makes room for them below */}
      <div
        className={`relative min-w-0 max-w-full ${m.reactions.length > 0 ? 'mb-4' : ''}`}
      >
        <div
          // focusable (Tab), so the keyboard can open the menu too
          tabIndex={hasMenu ? 0 : undefined}
          aria-haspopup={hasMenu ? 'menu' : undefined}
          {...(hasMenu ? longPress.bind((x, y) => onOpenMenu(m, x, y)) : {})}
          onContextMenu={(e) => {
            if (!hasMenu) return; // the browser's own menu
            if (longPress.handled(e)) return;
            e.preventDefault();
            // from the keyboard (the menu key, Shift+F10) there's no mouse
            // position: open at the bubble's middle instead
            const r = e.currentTarget.getBoundingClientRect();
            const fromKeyboard = e.clientX === 0 && e.clientY === 0;
            onOpenMenu(
              m,
              fromKeyboard ? r.left + r.width / 2 : e.clientX,
              fromKeyboard ? r.top + r.height / 2 : e.clientY,
            );
          }}
          onKeyDown={(e) => {
            // the bubble itself, not a quote / mention inside it
            if (!hasMenu || e.target !== e.currentTarget) return;
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            const r = e.currentTarget.getBoundingClientRect();
            onOpenMenu(m, r.left + r.width / 2, r.top + r.height / 2);
          }}
          // touch screens: no text selection / iOS callout, the long-press is the menu
          className={`relative max-w-[calc(58ch+1.5rem)] whitespace-pre-wrap wrap-anywhere rounded-2xl outline-none [-webkit-touch-callout:none] pointer-coarse:select-none focus-visible:ring-2 focus-visible:ring-accent ${
            bigEmoji
              ? `px-0.5 leading-[1.15] ${bigEmoji}`
              : `px-3 py-2 text-sm ${
                  mine
                    ? 'bg-bubble-mine text-white'
                    : 'bg-bubble-other text-fg ring-1 ring-line'
                }`
          } ${m.status === 'sending' ? 'opacity-60' : ''} ${
            m.id && m.id === editingId ? 'ring-2 ring-accent' : ''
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
          {m.unavailable ? (
            // a deleted account's: a title, and why
            <>
              <span className="block max-w-60 text-[13px] font-semibold">
                {MESSAGE_UNAVAILABLE_TEXT}
              </span>
              <span className="mt-0.5 block max-w-60 text-xs text-muted">
                {MESSAGE_UNAVAILABLE_REASON}
              </span>
            </>
          ) : (
            <MessageText
              body={m.body}
              highlight={highlight}
              mentionIds={m.mentionIds}
              myId={myId}
              onDark={mine && !bigEmoji}
              usernameOf={usernameOf}
            />
          )}
          {inBubble && (
            <>
              {/* an invisible copy at the end of the text keeps room on
                  the last line (or wraps to a new one); the real one sits
                  in the corner over it */}
              <span
                aria-hidden="true"
                className={`invisible ml-3 align-baseline ${metaClass}`}
              >
                {meta}
              </span>
              <span
                className={`absolute right-3 bottom-2 select-none ${metaClass} ${
                  mine ? 'text-white/75' : 'text-faint'
                }`}
              >
                {meta}
              </span>
            </>
          )}
        </div>
        <ReactionChips
          message={m}
          myId={myId}
          mine={mine}
          onReact={onReact}
          readOnly={readOnly}
        />
      </div>

      {/* below the bubble: big emoji's time, or what went wrong */}
      <span className="mt-0.5 text-xs text-faint empty:hidden">
        {bigEmoji && m.status === 'sending' && 'Sending…'}
        {bigEmoji && m.status === 'sent' && formatTime(m.createdAt)}
        {bigEmoji && m.status === 'sent' && m.editedAt && ' · edited'}
        {m.status === 'rejected' && (
          <span className="text-danger">{MESSAGE_REJECTED_TEXT}</span>
        )}
        {m.status === 'failed' && (
          <>
            <span className="text-danger">Not sent · </span>
            <button
              type="button"
              onClick={() => onRetry(m.clientMsgId)}
              className="font-medium text-danger underline"
            >
              Retry
            </button>
          </>
        )}
      </span>
    </>
  );

  if (!selecting) {
    return (
      <li
        data-message-id={m.id}
        className={`group flex max-w-[80%] flex-col ${mine ? 'items-end self-end' : 'items-start self-start'}`}
      >
        {row}
      </li>
    );
  }

  // select mode: the whole width is the click target. A message that can't
  // be selected (sending, failed, unavailable) keeps its place, no checkbox
  return (
    <li
      data-message-id={m.id}
      role={canAct ? 'checkbox' : undefined}
      aria-checked={canAct ? selected : undefined}
      tabIndex={canAct ? 0 : undefined}
      onClick={canAct ? () => onToggleSelect(m) : undefined}
      onKeyDown={(e) => {
        if (!canAct || (e.key !== ' ' && e.key !== 'Enter')) return;
        e.preventDefault(); // Space would scroll the list
        onToggleSelect(m);
      }}
      className={`-mx-3 flex items-center gap-3 self-stretch rounded-xl px-3 py-1 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        canAct ? 'cursor-pointer hover:bg-fg/5' : ''
      } ${selected ? 'bg-bubble-mine/15 hover:bg-bubble-mine/20' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center rounded-full text-white transition-colors ${
          !canAct ? '' : selected ? 'bg-bubble-mine' : 'ring-2 ring-line-strong'
        }`}
      >
        {selected && <CheckIcon />}
      </span>
      {/* the message where it always is (mine on the right); nothing in it
          is clickable now (quotes, reactions): the row takes the click */}
      <div
        className={`pointer-events-none flex min-w-0 flex-1 flex-col ${mine ? 'items-end' : 'items-start'}`}
      >
        <div
          className={`flex max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}
        >
          {row}
        </div>
      </div>
    </li>
  );
}
