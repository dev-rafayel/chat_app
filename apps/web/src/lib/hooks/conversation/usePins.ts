import { useEffect, useState } from 'react';
import type { ChatMessage, PinnedMessage } from '@chat/shared';
import { getPins, pinMessage, unpinMessage } from '../../api';
import { errorContext, logger } from '../../logger';

// The open chat's pinned messages, newest pin first. Loaded when a chat
// opens; live events (message.pinned / .unpinned / .updated / .deleted)
// keep them right while it's open.
export function usePins(token: string | null, conversationId?: string) {
  // the pins and the chat they belong to: another chat's pins are never
  // shown, even for a moment while the new ones load
  const [state, setState] = useState<{
    conversationId?: string;
    pins: PinnedMessage[];
  }>({ pins: [] });
  const [reloadKey, setReloadKey] = useState(0);
  const pins =
    conversationId && state.conversationId === conversationId ? state.pins : [];

  useEffect(() => {
    if (!token || !conversationId) return;
    let cancelled = false; // another chat opened before this answer came
    getPins(token, conversationId)
      .then(({ pins }) => {
        if (!cancelled) setState({ conversationId, pins });
      })
      // e.g. 403: removed from the group. The chat works without its pins
      .catch((err) => {
        if (cancelled) return;
        setState({ conversationId, pins: [] });
        logger.warn('pins load failed', {
          conversationId,
          ...errorContext(err),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token, conversationId, reloadKey]);

  // change the pins, only if they're the open chat's
  function update(
    forChat: string,
    change: (pins: PinnedMessage[]) => PinnedMessage[],
  ) {
    setState((prev) =>
      prev.conversationId === forChat
        ? { ...prev, pins: change(prev.pins) }
        : prev,
    );
  }

  // socket message.pinned (or my own pin's answer): newest first, once
  function onPinned(forChat: string, pin: PinnedMessage) {
    update(forChat, (prev) =>
      prev.some((p) => p.message.id === pin.message.id) ? prev : [pin, ...prev],
    );
  }

  function onUnpinned(forChat: string, messageId: string) {
    update(forChat, (prev) => prev.filter((p) => p.message.id !== messageId));
  }

  // a pinned message was edited: show its new text
  function onEdited(message: ChatMessage) {
    update(message.conversationId, (prev) =>
      prev.map((p) =>
        p.message.id === message.id
          ? { ...p, message: { ...p.message, body: message.body } }
          : p,
      ),
    );
  }

  // deleted: its pin is gone on the server too
  function onDeleted(forChat: string, messageId: string) {
    onUnpinned(forChat, messageId);
  }

  async function pin(messageId: string) {
    if (!token || !conversationId) return;
    try {
      const { pin } = await pinMessage(token, messageId);
      onPinned(conversationId, pin);
      logger.info('message pinned', { messageId, conversationId });
    } catch (err) {
      logger.warn('pin failed', { messageId, ...errorContext(err) });
    }
  }

  async function unpin(messageId: string) {
    if (!token || !conversationId) return;
    try {
      await unpinMessage(token, messageId);
      onUnpinned(conversationId, messageId);
      logger.info('message unpinned', { messageId, conversationId });
    } catch (err) {
      logger.warn('unpin failed', { messageId, ...errorContext(err) });
    }
  }

  return {
    pins,
    pin,
    unpin,
    onPinned,
    onUnpinned,
    onEdited,
    onDeleted,
    // after a reconnect: pins changed while the socket was down
    reload: () => setReloadKey((k) => k + 1),
  };
}
