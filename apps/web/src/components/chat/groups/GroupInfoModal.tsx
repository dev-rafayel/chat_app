'use client';

import { useEffect, useState } from 'react';
import type { GroupInfoModalProps, GroupInfoPartProps, RunSave } from './types';
import { LEAVE_GROUP_CONFIRM_TEXT } from './constants';
import {
  DELETE_REMOVED_GROUP_CONFIRM_TEXT,
  REMOVED_BAR_TEXT,
} from '@/constants';
import { ApiError } from '@/lib/apiError';
import { PhotoPickError } from '@/lib/avatar/avatarPhoto';
import { groupActions } from '@/lib/conversations/groupActions';
import { setInfoFor } from '@/lib/stores/navigation';
import { AddMembers } from './AddMembers';
import { GroupMembers } from './GroupMembers';
import { GroupProfile } from './GroupProfile';
import { GroupSettings } from './GroupSettings';

const close = () => setInfoFor(null);

// A group's info in a dialog over the chat (opened with ⓘ in its header):
// its photo and name (GroupProfile), its members (GroupMembers) and
// "Leave group"; admins also get the group's switches (GroupSettings), and
// whoever may add people gets AddMembers. This frame keeps
// what the parts share: one save at a time, and its error.
// Closes with ×, Escape, or a click outside.
export function GroupInfoModal({
  conversation,
  people,
  myId,
  contacts,
  onOpenUser,
  statusOf,
}: GroupInfoModalProps) {
  // 'add': the "Add members" checklist replaces the member list
  const [view, setView] = useState<'info' | 'add'>('info');
  // what's being saved right now, one at a time: 'leave', 'add', 'photo',
  // 'rename', 'admin:<id>', or the id of the member being removed
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // runs one save; on failure shows `failText` and stays open
  const run: RunSave = async (what, action, failText) => {
    setBusy(what);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      // refused (e.g. "Some of these people can't be added"): say why;
      // a photo that can't be opened / too big: its own message too;
      // anything else (network, 5xx): the generic text with "Try again"
      setError(
        (err instanceof ApiError && err.status < 500) ||
          err instanceof PhotoPickError
          ? err.message
          : failText,
      );
      return false;
    } finally {
      setBusy(null);
    }
  };

  const isAdmin = conversation.adminIds.includes(myId);
  const part: GroupInfoPartProps = {
    conversation,
    isAdmin,
    canAdd: isAdmin || !conversation.onlyAdminsAdd,
    busy,
    run,
    clearError: () => setError(null),
    actions: groupActions(conversation.id),
  };

  async function leave() {
    // removed already: "leaving" only deletes it from your list
    const text = conversation.removed
      ? DELETE_REMOVED_GROUP_CONFIRM_TEXT
      : LEAVE_GROUP_CONFIRM_TEXT;
    if (!window.confirm(text)) return;
    await run(
      'leave',
      part.actions.onLeave,
      "Couldn't leave the group. Try again.",
    );
  }

  return (
    // the backdrop: a click on it (not inside the dialog) closes
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-info-title"
        className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <header className="relative flex items-center justify-center px-4 pt-4 pb-2">
          {view === 'add' && (
            <button
              type="button"
              onClick={() => setView('info')}
              aria-label="Back to group info"
              className="absolute top-3 left-3 flex size-8 cursor-pointer items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100"
            >
              ←
            </button>
          )}
          <h2 id="group-info-title" className="text-sm font-semibold">
            {view === 'add' ? 'Add members' : 'Group info'}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close group info"
            className="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-lg leading-none text-zinc-500 hover:bg-zinc-200"
          >
            ×
          </button>
        </header>

        {view === 'add' ? (
          <AddMembers
            {...part}
            myId={myId}
            contacts={contacts}
            onDone={() => setView('info')}
            error={error}
          />
        ) : (
          <>
            <GroupProfile {...part} />
            {conversation.removed ? (
              // removed by the admin: who's in it now isn't yours to see
              <p className="px-4 pb-4 text-center text-sm text-zinc-500">
                {REMOVED_BAR_TEXT}
              </p>
            ) : (
              <>
                {isAdmin && <GroupSettings conversation={conversation} />}
                <GroupMembers
                  {...part}
                  people={people}
                  myId={myId}
                  onOpenUser={onOpenUser}
                  statusOf={statusOf}
                  onAdd={() => setView('add')}
                />
              </>
            )}
            <footer className="border-t border-zinc-200 p-3">
              {error && (
                <p className="pb-2 text-center text-sm text-red-600">{error}</p>
              )}
              <button
                type="button"
                onClick={leave}
                disabled={busy !== null}
                className="w-full cursor-pointer rounded-lg py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === 'leave'
                  ? 'Leaving…'
                  : conversation.removed
                    ? 'Delete chat'
                    : 'Leave group'}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
