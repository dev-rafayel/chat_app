import { useEffect, useRef, useState } from 'react';
// types only from @chat/shared: a value import would make the browser bundle
// the whole package (including server code like jsonwebtoken)
import type { ClientEvent } from '@chat/shared';
import { TYPING_SEND_EVERY_MS, TYPING_SHOW_MS } from '@/constants';

export function useTyping() {
  const [typingIds, setTypingIds] = useState<Set<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const lastSent = useRef<{ toUserId: string; at: number } | null>(null);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  function isTyping(userId: string) {
    return typingIds.has(userId);
  }

  function clear(userId: string) {
    // stops timer
    clearTimeout(timers.current.get(userId));
    timers.current.delete(userId);

    // remove from set
    setTypingIds((prev) => {
      if (!prev.has(userId)) return prev;
      const next = new Set(prev);
      next.delete(userId);
      return next;
    });
  }

  function onTyping(fromUserId: string) {
    // shows indicator
    setTypingIds((prev) =>
      prev.has(fromUserId) ? prev : new Set(prev).add(fromUserId),
    );

    // start timer over
    clearTimeout(timers.current.get(fromUserId));
    timers.current.set(
      fromUserId,
      setTimeout(() => clear(fromUserId), TYPING_SHOW_MS),
    );
  }

  function notifyTyping(toUserId: string, sendEvent: (event: ClientEvent) => void) {
    const last = lastSent.current;
    const now = Date.now();

    // sent to this same user less than 3s ago: skip
    if (
      last &&
      last.toUserId === toUserId &&
      now - last.at < TYPING_SEND_EVERY_MS
    ) {
      return;
    }

    sendEvent({ type: 'typing', toUserId });
    lastSent.current = { toUserId, at: now };
  }

  return { isTyping, onTyping, notifyTyping, clear };
}
