'use client';

import { useEffect, useState } from 'react';
import { LEAVE_GROUP_CONFIRM_TEXT } from '@/constants';
import { matchesSearch, nameOf } from '@/lib/users';
import type { SearchUser } from '@/lib/types';
import { GroupIcon } from './GroupIcon';
import { PersonInfo } from './PersonInfo';
import type { GroupInfoModalProps } from './types';

// A group's info in a dialog over the chat (opened with ⓘ in its header):
// its name, its members (searchable; click one to open their page) and
// "Leave group". Closes with ×, Escape, or a click outside.
export function GroupInfoModal({
  conversation,
  people,
  myId,
  onOpenUser,
  onLeave,
  onClose,
}: GroupInfoModalProps) {
  const [query, setQuery] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // you first, then everyone by name; the search filters by name/@username
  const members = conversation.memberIds
    .map((id) => ({ id, person: people.get(id) ?? null }))
    .filter(
      ({ person }) => !query.trim() || (person && matchesSearch(person, query)),
    )
    .sort((a, b) => {
      if (a.id === myId) return -1;
      if (b.id === myId) return 1;
      return sortName(a.person).localeCompare(sortName(b.person));
    });

  async function handleLeave() {
    if (!window.confirm(LEAVE_GROUP_CONFIRM_TEXT)) return;
    setLeaving(true);
    setError(null);
    try {
      await onLeave();
    } catch {
      setError("Couldn't leave the group. Try again.");
      setLeaving(false);
    }
  }

  return (
    // the backdrop: a click on it (not inside the dialog) closes
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="group-info-title"
        className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <header className="relative flex items-center justify-center px-4 pt-4 pb-2">
          <h2 id="group-info-title" className="text-sm font-semibold">
            Group info
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group info"
            className="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-lg leading-none text-zinc-500 hover:bg-zinc-200"
          >
            ×
          </button>
        </header>

        <div className="flex flex-col items-center gap-1 px-4 pb-4 text-center">
          <span className="mb-1 flex size-16 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
            <GroupIcon className="h-8 w-8" />
          </span>
          <h3 className="max-w-full truncate text-base font-semibold text-zinc-900">
            {conversation.title}
          </h3>
          <p className="text-xs text-zinc-500">
            {conversation.memberIds.length} members
          </p>
        </div>

        <div className="px-4 pb-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search members…"
            aria-label="Search members"
            autoFocus
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
          />
        </div>

        <ul className="min-h-0 flex-1 overflow-y-auto px-2">
          {members.map(({ id, person }) => (
            <li key={id}>
              {person ? (
                <button
                  type="button"
                  onClick={() => onOpenUser(id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-zinc-50"
                >
                  <PersonInfo user={person} />
                  {id === myId && (
                    <span className="shrink-0 text-xs text-zinc-400">You</span>
                  )}
                </button>
              ) : (
                // not loaded (or the account was deleted): nothing to open
                <span className="block px-2 py-2 text-sm text-zinc-500 italic">
                  Unknown user
                </span>
              )}
            </li>
          ))}
          {members.length === 0 && (
            <li className="px-2 py-3 text-center text-sm text-zinc-500">
              No members match
            </li>
          )}
        </ul>

        <footer className="border-t border-zinc-200 p-3">
          {error && (
            <p className="pb-2 text-center text-sm text-red-600">{error}</p>
          )}
          <button
            type="button"
            onClick={handleLeave}
            disabled={leaving}
            className="w-full cursor-pointer rounded-lg py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {leaving ? 'Leaving…' : 'Leave group'}
          </button>
        </footer>
      </div>
    </div>
  );
}

// unknown people sort last
function sortName(person: SearchUser | null): string {
  return person ? nameOf(person).toLowerCase() : '￿';
}
