'use client';

import { useEffect, useState } from 'react';
import type { MessageSearchResult } from '@chat/shared';
import { searchMessages } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { MESSAGE_SEARCH_DEBOUNCE_MS } from '@/constants';

type Found = MessageSearchResult & {
  key: string; // which chat + text these are for
  index: number; // the match shown now: 0 = the newest
  error: string | null;
};

// Search in the open chat (🔍 in its header). Results are newest first;
// "older" / "newer" step through them, and each step calls onJump with
// the message id (the list scrolls there and flashes it).
// Everything is keyed by chat + text, so switching chats closes the search
// and old answers never show up for a new query: no effects to reset state
export function useMessageSearch(
  token: string | null,
  conversationId: string | undefined,
  onJump: (messageId: string) => void,
) {
  const [openFor, setOpenFor] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found | null>(null);

  const open = !!conversationId && openFor === conversationId;
  const text = query.trim();
  const key = `${conversationId}\n${text}`;
  const current = found?.key === key ? found : null;

  // typing pauses for a moment -> ask the server
  useEffect(() => {
    if (!open || !token || !conversationId || !text) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await searchMessages(token, conversationId, text);
        if (cancelled) return;
        setFound({ ...result, key, index: 0, error: null });
        const newest = result.matches[0];
        if (newest) onJump(newest.id);
      } catch (err) {
        if (!cancelled)
          setFound({
            matches: [],
            more: false,
            key,
            index: 0,
            error: getErrorMessage(err),
          });
      }
    }, MESSAGE_SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, token, conversationId, text, key, onJump]);

  // +1 = an older match, -1 = a newer one
  function step(by: 1 | -1) {
    if (!current) return;
    const index = current.index + by;
    const match = current.matches[index];
    if (!match) return;
    setFound({ ...current, index });
    onJump(match.id);
  }

  return {
    open,
    query,
    setQuery,
    // the text to mark in the messages ('' = nothing)
    highlight: open ? text : '',
    matches: current?.matches ?? [],
    more: current?.more ?? false,
    index: current?.index ?? 0,
    error: current?.error ?? null,
    loading: open && !!text && !current,
    toggle() {
      setOpenFor(open ? null : (conversationId ?? null));
      setQuery('');
    },
    close() {
      setOpenFor(null);
      setQuery('');
    },
    older: () => step(1),
    newer: () => step(-1),
  };
}
