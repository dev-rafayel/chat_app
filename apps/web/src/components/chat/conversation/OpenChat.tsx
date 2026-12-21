'use client';

import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import * as chat from '@/lib/stores/chat';
import { useChatStore } from '@/lib/stores/chat';
import { focus, setEditing, useNavigation } from '@/lib/stores/navigation';
import { pin, unpin, usePinnedIn } from '@/lib/stores/pins';
import { deleteRemovedGroup } from '@/lib/conversations/groupActions';
import type { DeleteScope } from '@chat/shared';
import type { UiMessage } from '@/lib/types';
import { AccountDeletedBar } from './AccountDeletedBar';
import { AdminsOnlyBar } from './AdminsOnlyBar';
import { BlockedBar } from './BlockedBar';
import { ChatHeader } from './ChatHeader';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { CHAT_CONFIRM_TEXTS } from '../sidebar/constants';
import { DeleteMessageDialog } from './DeleteMessageDialog';
import { MessageComposer } from './MessageComposer';
import { MessageList } from './MessageList';
import { MessageSearchBar } from './MessageSearchBar';
import { PinnedBar } from './PinnedBar';
import { RemovedBar } from './RemovedBar';
import { SelectionBar } from './SelectionBar';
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
  const { messages, loadingHistory, nextCursor, loadingOlder, historyFailed } =
    useChatStore(useShallow((s) => s));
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

  // Select mode: which messages (by id), in which chat. Like `replying`,
  // only while that chat is open; messages deleted meanwhile drop out, and
  // none left = not selecting anymore
  const [selection, setSelection] = useState<{
    chatId: string;
    ids: ReadonlySet<string>;
  } | null>(null);
  const [deletingSelected, setDeletingSelected] = useState(false);
  // the removed bar's "Delete chat?" is asked
  const [deletingChat, setDeletingChat] = useState(false);
  const selected =
    selection && selection.chatId === conversationId
      ? messages.filter((m) => m.id && selection.ids.has(m.id)) // oldest first
      : [];
  const selecting = selected.length > 0;
  const selectedIds = selecting
    ? new Set(selected.map((m) => m.id!))
    : undefined;

  function startSelect(message: UiMessage) {
    if (!conversationId || !message.id) return;
    setEditing(null); // the bar takes the message box's place
    setReplying(null);
    setDeletingSelected(false); // left over if the last selection vanished
    setSelection({ chatId: conversationId, ids: new Set([message.id]) });
  }

  function toggleSelect(message: UiMessage) {
    if (!conversationId || !message.id || !selectedIds) return;
    const ids = new Set(selectedIds);
    if (ids.has(message.id)) ids.delete(message.id);
    else ids.add(message.id);
    setSelection(ids.size > 0 ? { chatId: conversationId, ids } : null);
  }

  // Escape stops selecting (not while its Delete dialog is open: Escape
  // closes that first)
  useEffect(() => {
    if (!selecting || deletingSelected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelection(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selecting, deletingSelected]);

  function copySelected() {
    // no clipboard (not https, or refused): nothing to do
    navigator.clipboard
      ?.writeText(selected.map((m) => m.body).join('\n'))
      .catch(() => {});
    setSelection(null);
  }

  function deleteOne(id: string, scope: DeleteScope) {
    if (editing?.id === id) setEditing(null);
    chat.remove(id, scope);
  }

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
        onDelete={deleteOne}
        selectedIds={selectedIds}
        onStartSelect={startSelect}
        onToggleSelect={toggleSelect}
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
        failed={historyFailed}
        onRetryLoad={chat.retryHistory}
        authorName={authorName}
        // a direct chat (no names above bubbles): the header's name is the
        // other person's
        partnerName={authorName ? undefined : header.title}
      />
      {selecting ? (
        <SelectionBar
          count={selected.length}
          onCancel={() => setSelection(null)}
          onCopy={copySelected}
          onDelete={() => setDeletingSelected(true)}
        />
      ) : partnerDeleted ? (
        <AccountDeletedBar />
      ) : blockedUserId ? (
        <BlockedBar userId={blockedUserId} />
      ) : removed ? (
        <RemovedBar onDelete={() => setDeletingChat(true)} />
      ) : adminsOnly && conversationId ? (
        <AdminsOnlyBar conversationId={conversationId} />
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
      {removed && deletingChat && conversationId && (
        <ConfirmDialog
          title={CHAT_CONFIRM_TEXTS.deleteRemoved()[0]}
          text={CHAT_CONFIRM_TEXTS.deleteRemoved()[1]}
          confirmLabel={CHAT_CONFIRM_TEXTS.deleteRemoved()[2]}
          onConfirm={() => void deleteRemovedGroup(conversationId)}
          onClose={() => setDeletingChat(false)}
        />
      )}
      {selecting && deletingSelected && (
        <DeleteMessageDialog
          count={selected.length}
          // "for everyone" only if they're all mine
          mine={selected.every((m) => m.authorId === myId)}
          partnerName={authorName ? undefined : header.title}
          onDelete={(scope) => {
            setDeletingSelected(false);
            setSelection(null);
            for (const m of selected) deleteOne(m.id!, scope);
          }}
          onClose={() => setDeletingSelected(false)}
        />
      )}
    </>
  );
}
