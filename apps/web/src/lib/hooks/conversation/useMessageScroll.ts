import { useLayoutEffect, useRef } from 'react';
import type { MessageScrollInput } from './types';
import { LOAD_OLDER_AT } from './constants';

// Where the message list is scrolled: at the bottom when a message
// arrives, kept in place when older ones are put on top, and at one
// message when it's focused (a notification, a quote, a pin, a search
// match). Scrolling near the top loads older pages. Returns the refs and
// the handlers for MessageList's <ul>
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

  function requestOlder() {
    const list = listRef.current;
    if (!list || !hasOlder || loadingOlder) return;
    beforeLoad.current = { height: list.scrollHeight, top: list.scrollTop };
    onLoadOlder();
  }

  function onScroll() {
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

  return { listRef, bottomRef, onScroll, requestOlder };
}
