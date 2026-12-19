import { create } from 'zustand';
import type { ClientEvent } from '@chat/shared';
import { TYPING_SEND_EVERY_MS, TYPING_SHOW_MS } from './constants';

// Who is typing where: "conversationId:userId" (in a group several people
// can type at once, and one person can type in two chats)
export const useTypingStore = create(() => ({
  keys: new Set() as ReadonlySet<string>,
}));
const set = useTypingStore.setState;

const keyOf = (conversationId: string, userId: string) =>
  `${conversationId}:${userId}`;

// outside the state: changing them needs no re-render
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let lastSent: { conversationId: string; at: number } | null = null;

// someone typed: show it, and hide it TYPING_SHOW_MS after the last one
export function onTyping(conversationId: string, userId: string) {
  const key = keyOf(conversationId, userId);
  set((s) => (s.keys.has(key) ? s : { keys: new Set(s.keys).add(key) }));
  clearTimeout(timers.get(key));
  timers.set(
    key,
    setTimeout(() => clearTyping(conversationId, userId), TYPING_SHOW_MS),
  );
}

// they sent the message (or the timer ran out)
export function clearTyping(conversationId: string, userId: string) {
  const key = keyOf(conversationId, userId);
  clearTimeout(timers.get(key));
  timers.delete(key);
  set((s) => {
    if (!s.keys.has(key)) return s;
    const keys = new Set(s.keys);
    keys.delete(key);
    return { keys };
  });
}

// you typed: tell the others, at most every TYPING_SEND_EVERY_MS per chat
export function notifyTyping(
  conversationId: string,
  sendEvent: (event: ClientEvent) => void,
) {
  const now = Date.now();
  if (
    lastSent?.conversationId === conversationId &&
    now - lastSent.at < TYPING_SEND_EVERY_MS
  )
    return;
  sendEvent({ type: 'typing', conversationId });
  lastSent = { conversationId, at: now };
}

export function resetTyping() {
  timers.forEach(clearTimeout);
  timers.clear();
  lastSent = null;
  set({ keys: new Set() });
}

// the people typing in this chat right now (ids, in the order they started)
export function useTypingIn(conversationId: string | undefined): string[] {
  const keys = useTypingStore((s) => s.keys);
  if (!conversationId) return [];
  const prefix = `${conversationId}:`;
  return [...keys]
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
}
