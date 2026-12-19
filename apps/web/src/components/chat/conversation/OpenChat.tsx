'use client';

import { useState } from 'react';
import type { UiMessage } from '@/lib/types';
import { BlockedBar } from './BlockedBar';
import { ChatHeader } from './ChatHeader';
import { MessageComposer } from './MessageComposer';
import { MessageList } from './MessageList';
import { MessageSearchBar } from './MessageSearchBar';
import { PinnedBar } from './PinnedBar';
import { RemovedBar } from './RemovedBar';
import type { OpenChatProps } from './types';

// The open chat on the right: header, search bar (🔍), pinned bar, the
// messages, and the composer at the bottom ("You blocked…" / "You were
// removed" in its place when you can't write)
export function OpenChat({
  myId,
  conversationId,
  header,
  chat,
  search,
  pins,
  editing,
  onEditingChange,
  focusId,
  onFocus,
  personName,
  usernameOf,
  authorName,
  mentionable,
  mentionsIn,
  removed,
  onDeleteRemoved,
  blockedUserId,
  onUnblock,
  onTyping,
}: OpenChatProps) {
  // the message being answered, and its chat. Only shown while that chat
  // is open; found in the loaded messages, so an edit shows and a delete
  // ends it
  const [replying, setReplying] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);
  const replyTo =
    (replying?.chatId === conversationId &&
      chat.messages.find((m) => m.id === replying?.messageId)) ||
    null;

  function startReply(message: UiMessage) {
    if (!conversationId || !message.id) return;
    onEditingChange(null); // one at a time: answering or editing
    setReplying({ chatId: conversationId, messageId: message.id });
  }

  const pinnedIds = new Set(pins.pins.map((p) => p.message.id));

  return (
    <>
      <ChatHeader {...header} />
      {search.open && (
        <MessageSearchBar
          query={search.query}
          onQueryChange={search.setQuery}
          count={search.matches.length}
          more={search.more}
          index={search.index}
          loading={search.loading}
          error={search.error}
          onOlder={search.older}
          onNewer={search.newer}
          onClose={search.close}
        />
      )}
      <PinnedBar
        // a new pin: start again at the newest
        key={pins.pins[0]?.message.id ?? 'none'}
        pins={pins.pins}
        personName={personName}
        onOpen={onFocus}
        onUnpin={removed ? undefined : pins.unpin}
      />
      <MessageList
        messages={chat.messages}
        myId={myId}
        onRetry={chat.retry}
        hasOlder={chat.hasOlder}
        loadingOlder={chat.loadingOlder}
        onLoadOlder={chat.loadOlder}
        onStartEdit={(m) => {
          setReplying(null);
          onEditingChange(m);
        }}
        editingId={editing?.id}
        onDelete={(id) => {
          if (editing?.id === id) onEditingChange(null);
          chat.remove(id);
        }}
        focusId={focusId}
        onFocused={() => onFocus(null)}
        highlight={search.highlight}
        onReact={chat.react}
        onReply={startReply}
        pinnedIds={pinnedIds}
        onPin={pins.pin}
        onUnpin={pins.unpin}
        onOpenQuote={onFocus}
        personName={personName}
        usernameOf={usernameOf}
        readOnly={removed}
        loading={chat.loadingHistory}
        authorName={authorName}
      />
      {blockedUserId ? (
        <BlockedBar onUnblock={() => onUnblock(blockedUserId)} />
      ) : removed ? (
        <RemovedBar onDelete={onDeleteRemoved} />
      ) : (
        <MessageComposer
          // a new key = a fresh composer whose draft starts from the
          // edited message's text (or empty when not editing)
          key={editing?.id ?? 'new'}
          editing={editing}
          onEdit={(id, body) => {
            onEditingChange(null);
            chat.edit(id, body, mentionsIn(body));
          }}
          onCancelEdit={() => onEditingChange(null)}
          replyingTo={
            replyTo && {
              id: replyTo.id!,
              name: personName(replyTo.authorId),
              body: replyTo.body,
            }
          }
          onCancelReply={() => setReplying(null)}
          mentionable={mentionable}
          onSend={(body) => {
            chat.send(body, replyTo ?? undefined, mentionsIn(body));
            setReplying(null);
          }}
          onTyping={onTyping}
        />
      )}
    </>
  );
}
