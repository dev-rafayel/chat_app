import { useEffect } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import type { ChatMessage, PinnedMessage } from '@chat/shared';
import { getPins, pinMessage, unpinMessage } from '@/lib/api';
import { errorContext, logger } from '@/lib/logger';
import { getAccessToken } from '@/lib/session';
import { useChatStore } from './chat';

// The open chat's pinned messages, newest pin first. Loaded when a chat
// opens; live events (message.pinned / .unpinned / .updated / .deleted)
// keep them right while it's open. Kept with the chat they belong to:
// another chat's pins are never shown, even for a moment while the new
// ones load
const initial = {
  conversationId: undefined as string | undefined,
  pins: [] as PinnedMessage[],
};
export const usePinsStore = create(() => initial);
const { setState: set, getState: get } = usePinsStore;
const NO_PINS: PinnedMessage[] = []; // the same array every time (no re-render)

// +1 per load: another chat opened before this answer came
let loadSeq = 0;

export async function loadPins(conversationId: string) {
  const token = getAccessToken();
  if (!token) return;
  const seq = ++loadSeq;
  try {
    const { pins } = await getPins(token, conversationId);
    if (seq === loadSeq) set({ conversationId, pins });
  } catch (err) {
    // e.g. 403: removed from the group. The chat works without its pins
    if (seq !== loadSeq) return;
    set({ conversationId, pins: [] });
    logger.warn('pins load failed', { conversationId, ...errorContext(err) });
  }
}

// after a reconnect: pins changed while the socket was down
export function reloadPins() {
  const openId = useChatStore.getState().active?.conversation?.id;
  if (openId) void loadPins(openId);
}

// for OpenChat: this chat's pins, loaded when it opens
export function usePinnedIn(conversationId: string | undefined) {
  const state = usePinsStore(useShallow((s) => s));
  useEffect(() => {
    if (conversationId) void loadPins(conversationId);
  }, [conversationId]);
  return conversationId && state.conversationId === conversationId
    ? state.pins
    : NO_PINS;
}

// change the pins, only if they're that chat's
function update(
  forChat: string,
  change: (pins: PinnedMessage[]) => PinnedMessage[],
) {
  if (get().conversationId === forChat) set({ pins: change(get().pins) });
}

// socket message.pinned (or my own pin's answer): newest first, once
export const onPinned = (forChat: string, pin: PinnedMessage) =>
  update(forChat, (pins) =>
    pins.some((p) => p.message.id === pin.message.id) ? pins : [pin, ...pins],
  );

// unpinned, or the message was deleted (its pin is gone on the server too)
export const onUnpinned = (forChat: string, messageId: string) =>
  update(forChat, (pins) => pins.filter((p) => p.message.id !== messageId));

// a pinned message was edited: show its new text
export const onPinEdited = (message: ChatMessage) =>
  update(message.conversationId, (pins) =>
    pins.map((p) =>
      p.message.id === message.id
        ? { ...p, message: { ...p.message, body: message.body } }
        : p,
    ),
  );

export async function pin(messageId: string) {
  const token = getAccessToken();
  const conversationId = get().conversationId;
  if (!token || !conversationId) return;
  try {
    const { pin } = await pinMessage(token, messageId);
    onPinned(conversationId, pin);
    logger.info('message pinned', { messageId, conversationId });
  } catch (err) {
    logger.warn('pin failed', { messageId, ...errorContext(err) });
  }
}

export async function unpin(messageId: string) {
  const token = getAccessToken();
  const conversationId = get().conversationId;
  if (!token || !conversationId) return;
  try {
    await unpinMessage(token, messageId);
    onUnpinned(conversationId, messageId);
    logger.info('message unpinned', { messageId, conversationId });
  } catch (err) {
    logger.warn('unpin failed', { messageId, ...errorContext(err) });
  }
}

export function resetPins() {
  loadSeq++;
  set(initial);
}
