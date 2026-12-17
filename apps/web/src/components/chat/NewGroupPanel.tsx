'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { createGroup } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { matchesSearch } from '@/lib/users';
import { GROUP_MEMBERS_MAX, GROUP_TITLE_MAX } from '@/constants';
import { UserLabel } from './UserLabel';
import type { NewGroupPanelProps } from './types';

// "New group": a title, and members picked from the people you already have
// direct chats with (new people are found only by phone, in "New chat").
// Replaces the chat list in the sidebar while open; ← goes back.
export function NewGroupPanel({
  contacts,
  onCreated,
  onClose,
}: NewGroupPanelProps) {
  const { accessToken } = useAuth();
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = contacts.filter((c) => matchesSearch(c, query));
  // you are one of the members too
  const full = picked.size >= GROUP_MEMBERS_MAX - 1;
  const canCreate = title.trim() !== '' && picked.size > 0 && !creating;

  function toggle(userId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!accessToken || !canCreate) return;

    setCreating(true);
    setError(null);
    try {
      const { conversation } = await createGroup(accessToken, {
        title: title.trim(),
        memberIds: [...picked],
      });
      if (conversation.type !== 'group') throw new Error('not a group');
      // ids and a count only: the title is the user's own text
      logger.info('group created', {
        conversationId: conversation.id,
        members: picked.size,
      });
      onCreated(conversation);
    } catch (err) {
      logger.warn('group create failed', errorContext(err));
      setError(getErrorMessage(err));
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to chats"
          className="cursor-pointer rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-sm font-semibold">New group</h2>
      </div>

      <form onSubmit={handleCreate} className="flex flex-col gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={GROUP_TITLE_MAX}
          placeholder="Group name"
          aria-label="Group name"
          autoFocus
          className="rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
        />

        {contacts.length === 0 ? (
          <p className="px-1 text-sm text-zinc-500">
            Members come from your chats. Start a chat with someone first (New
            chat), then add them here.
          </p>
        ) : (
          <>
            <div className="flex items-baseline justify-between px-1">
              <span className="text-xs font-medium text-zinc-500">Members</span>
              <span className="text-xs text-zinc-400">
                {picked.size} selected
              </span>
            </div>
            {contacts.length > 6 && (
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people…"
                aria-label="Search people"
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm outline-none focus:border-zinc-900"
              />
            )}
            <ul className="flex flex-col">
              {shown.map((person) => {
                const on = picked.has(person.id);
                return (
                  <li key={person.id}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-zinc-100 ${
                        !on && full ? 'cursor-not-allowed opacity-50' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={!on && full}
                        onChange={() => toggle(person.id)}
                        className="h-4 w-4 accent-zinc-900"
                      />
                      <UserLabel user={person} />
                    </label>
                  </li>
                );
              })}
              {shown.length === 0 && (
                <li className="px-2 text-sm text-zinc-500">No one matches</li>
              )}
            </ul>
            {full && (
              <p className="px-1 text-xs text-zinc-500">
                A group can have up to {GROUP_MEMBERS_MAX} people.
              </p>
            )}
          </>
        )}

        {error && <p className="px-1 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={!canCreate}
          className="h-10 cursor-pointer rounded-md bg-zinc-900 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {creating ? 'Creating…' : 'Create group'}
        </button>
      </form>
    </div>
  );
}
