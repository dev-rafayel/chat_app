import { useLayoutEffect, useRef, useState } from 'react';
import type { MessageScrollInput } from './types';
import { JUMP_BUTTON_AT, LOAD_OLDER_AT, NEAR_BOTTOM_AT } from './constants';

// Where the message list is scrolled: at the bottom when a message
// arrives, kept in place when older ones are put on top, and at one
// message when it's focused (a notification, a quote, a pin, a search
// match). Scrolling near the top loads older pages. Scrolled up a
// screen or so: `away` (MessageList shows ↓) and `unseen`, the messages that
// arrived since. Returns the refs and the handlers for MessageList's <ul>
export function useMessageScroll({
  messages,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  focusId,
  onFocused,
}: MessageScrollInput) {
  const listRef = useRef<HTMLUListElement>(null);
  const bottomRef = useRef<HTMLLIElement>(null);
  // first/last message as of the previous render: tells "older ones were
  // added at the top" apart from "a new one arrived at the bottom"
  const edges = useRef<{ first?: string; last?: string }>({});
  // scroll size just before asking for older messages, to restore the position
  const beforeLoad = useRef<{ height: number; top: number } | null>(null);
  // near the bottom: a new message scrolls into view (else it's counted)
  const nearBottom = useRef(true);
  // scrolled up far: the ↓ button; `seenLast` is the newest message when it
  // appeared, so the ones after it are the unseen ones
  const [away, setAway] = useState(false);
  const [seenLast, setSeenLast] = useState<string | undefined>(undefined);

  function requestOlder() {
    const list = listRef.current;
    if (!list || !hasOlder || loadingOlder) return;
    beforeLoad.current = { height: list.scrollHeight, top: list.scrollTop };
    onLoadOlder();
  }

  function onScroll() {
    const list = listRef.current;
    if (!list) return;
    if (list.scrollTop < LOAD_OLDER_AT) requestOlder();
    const fromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    nearBottom.current = fromBottom < NEAR_BOTTOM_AT;
    const farAway = fromBottom > JUMP_BUTTON_AT;
    if (farAway !== away) {
      setAway(farAway);
      setSeenLast(farAway ? messages.at(-1)?.clientMsgId : undefined);
    }
  }

  // the ↓ button: smoothly back to the newest message
  function jumpToLatest() {
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  // arrived since you scrolled away (0 if that message is gone meanwhile)
  const seenAt = seenLast
    ? messages.findIndex((m) => m.clientMsgId === seenLast)
    : -1;
  const unseen = away && seenAt >= 0 ? messages.length - 1 - seenAt : 0;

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

    // a new message at the bottom: into view if you were reading the
    // latest, if it's yours (still sending), or if a chat just opened.
    // Reading older ones: stay put, the ↓ button counts it
    if (last !== prev.last) {
      const opened = !prev.last || first !== prev.first;
      const mine = messages.at(-1)?.status === 'sending';
      if (opened || mine || nearBottom.current) {
        bottomRef.current?.scrollIntoView({ block: 'end' });
        nearBottom.current = true;
      }
    }
  }, [messages]);

  // Jump to one message. Declared after the effect above, so it runs after
  // it and wins over "scroll to bottom". Not in the loaded pages yet: load
  // older ones until it is, or until the start of the chat (then it's gone:
  // just stop).
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!focusId || !list) return; // nothing to do, or still loading the chat

    const target = list.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(focusId)}"]`,
    );
    if (target) {
      target.scrollIntoView({ block: 'center' });
      // light up its row for a moment: a CSS animation on the whole message
      // (author's name, bubble, reactions, time), no React state. Taken off
      // when it ends (its clip-path would cut off anything sticking out)
      target.classList.remove('message-flash');
      void target.offsetWidth; // restart it if it's opened again
      target.classList.add('message-flash');
      // (only its own end: a reaction popping in inside it bubbles up too)
      const done = (e: AnimationEvent) => {
        if (e.animationName !== 'message-flash') return;
        target.classList.remove('message-flash');
        target.removeEventListener('animationend', done);
      };
      target.addEventListener('animationend', done);
      onFocused?.();
    } else if (hasOlder) {
      if (!loadingOlder) onLoadOlder(); // the next page may have it
    } else {
      onFocused?.(); // whole chat loaded and it's not there: give up
    }
  }, [messages, focusId, hasOlder, loadingOlder, onLoadOlder, onFocused]);

  return {
    listRef,
    bottomRef,
    onScroll,
    requestOlder,
    away,
    unseen,
    jumpToLatest,
  };
}
