'use client';

import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import * as chat from '@/lib/stores/chat';
import { useChatStore } from '@/lib/stores/chat';
import { focus, setEditing, useNavigation } from '@/lib/stores/navigation';
import { pin, unpin, usePinnedIn } from '@/lib/stores/pins';
import { deleteRemovedGroup } from '@/lib/conversations/groupActions';
import type { UiMessage } from '@/lib/types';
import { AccountDeletedBar } from './AccountDeletedBar';
import { AdminsOnlyBar } from './AdminsOnlyBar';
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
// removed" / "Only admins can send" in its place when you can't write)
export function OpenChat({
  myId,
  conversationId,
  header,
  search,
  personName,
  usernameOf,
  authorName,
  mentionable,
  mentionsIn,
  removed,
  adminsOnly,
  blockedUserId,
  partnerDeleted,
  onTyping,
}: OpenChatProps) {
  const pins = usePinnedIn(conversationId);
  const editing = useNavigation((s) => s.editing);
  const focusMessageId = useNavigation((s) => s.focusMessageId);
  const { messages, loadingHistory, nextCursor, loadingOlder } = useChatStore(
    useShallow((s) => s),
  );
  // the message being answered, and its chat. Only shown while that chat
  // is open; found in the loaded messages, so an edit shows and a delete
  // ends it
  const [replying, setReplying] = useState<{
    chatId: string;
    messageId: string;
  } | null>(null);
  const replyTo =
    (replying?.chatId === conversationId &&
      messages.find((m) => m.id === replying?.messageId)) ||
    null;

  function startReply(message: UiMessage) {
    if (!conversationId || !message.id) return;
    setEditing(null); // one at a time: answering or editing
    setReplying({ chatId: conversationId, messageId: message.id });
  }

  const pinnedIds = new Set(pins.map((p) => p.message.id));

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
        key={pins[0]?.message.id ?? 'none'}
        pins={pins}
        personName={personName}
        onOpen={focus}
        onUnpin={removed ? undefined : unpin}
      />
      <MessageList
        messages={messages}
        myId={myId}
        onRetry={chat.retry}
        hasOlder={nextCursor !== null}
        loadingOlder={loadingOlder}
        onLoadOlder={chat.loadOlder}
        onStartEdit={(m) => {
          setReplying(null);
          setEditing(m);
        }}
        editingId={editing?.id}
        onDelete={(id) => {
          if (editing?.id === id) setEditing(null);
          chat.remove(id);
        }}
        focusId={focusMessageId}
        onFocused={() => focus(null)}
        highlight={search.highlight}
        onReact={chat.react}
        onReply={startReply}
        pinnedIds={pinnedIds}
        onPin={pin}
        onUnpin={unpin}
        onOpenQuote={focus}
        personName={personName}
        usernameOf={usernameOf}
        readOnly={removed}
        loading={loadingHistory}
        authorName={authorName}
      />
      {partnerDeleted ? (
        <AccountDeletedBar />
      ) : blockedUserId ? (
        <BlockedBar userId={blockedUserId} />
      ) : removed ? (
        <RemovedBar
          onDelete={() =>
            conversationId && void deleteRemovedGroup(conversationId)
          }
        />
      ) : adminsOnly ? (
        <AdminsOnlyBar />
      ) : (
        <MessageComposer
          // a new key = a fresh composer whose draft starts from the
          // edited message's text (or empty when not editing)
          key={editing?.id ?? 'new'}
          editing={editing}
          onEdit={(id, body) => {
            setEditing(null);
            chat.edit(id, body, mentionsIn(body));
          }}
          onCancelEdit={() => setEditing(null)}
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
