import { useEffect, useRef, useState } from 'react';
// types only from @chat/shared: a value import would make the browser bundle
// the whole package (including server code like jsonwebtoken)
import type { ClientEvent } from '@chat/shared';
import { TYPING_SHOW_MS, TYPING_SEND_EVERY_MS } from './constants';

// who is typing where: "conversationId:userId" (in a group, several people
// can type at once, and the same person can type in two chats)
function keyOf(conversationId: string, userId: string) {
  return `${conversationId}:${userId}`;
}

export function useTyping() {
  const [typingKeys, setTypingKeys] = useState<Set<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const lastSent = useRef<{ conversationId: string; at: number } | null>(null);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  // the people typing in this chat right now (ids, in the order they started)
  function typingIn(conversationId: string | undefined): string[] {
    if (!conversationId) return [];
    const prefix = `${conversationId}:`;
    return [...typingKeys]
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length));
  }

  function clear(conversationId: string, userId: string) {
    const key = keyOf(conversationId, userId);
    // stops timer
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);

    // remove from set
    setTypingKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  function onTyping(conversationId: string, fromUserId: string) {
    const key = keyOf(conversationId, fromUserId);
    // shows indicator
    setTypingKeys((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));

    // start timer over
    clearTimeout(timers.current.get(key));
    timers.current.set(
      key,
      setTimeout(() => clear(conversationId, fromUserId), TYPING_SHOW_MS),
    );
  }

  function notifyTyping(
    conversationId: string,
    sendEvent: (event: ClientEvent) => void,
  ) {
    const last = lastSent.current;
    const now = Date.now();

    // sent for this same chat less than 3s ago: skip
    if (
      last &&
      last.conversationId === conversationId &&
      now - last.at < TYPING_SEND_EVERY_MS
    ) {
      return;
    }

    sendEvent({ type: 'typing', conversationId });
    lastSent.current = { conversationId, at: now };
  }

  return { typingIn, onTyping, notifyTyping, clear };
}
