'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { createGroup } from '@/lib/api';
import { getErrorMessage } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { GROUP_MEMBERS_MAX, GROUP_TITLE_MAX } from '@/constants';
import type { SearchUser } from '@/lib/types';
import { FindByPhone } from './FindByPhone';
import { PeoplePicker } from './PeoplePicker';
import type { NewGroupPanelProps } from '../types';

// "New group": a title, and members picked from the people you already have
// direct chats with (new people are found only by phone, in "New chat").
// Replaces the chat list in the sidebar while open; ← goes back.
export function NewGroupPanel({
  contacts,
  onCreated,
  onClose,
}: NewGroupPanelProps) {
  const { accessToken, user } = useAuth();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // people found by phone (not in your chats): listed first, ticked
  const [found, setFound] = useState<SearchUser[]>([]);
  const people = [
    ...found,
    ...contacts.filter((c) => !found.some((f) => f.id === c.id)),
  ];
  const excluded = new Map(user ? [[user.id, "That's you"]] : []);

  function addFound(person: SearchUser) {
    setFound((prev) => [person, ...prev.filter((p) => p.id !== person.id)]);
    setPicked((prev) =>
      // you are one of the members too
      prev.size >= GROUP_MEMBERS_MAX - 1 ? prev : new Set(prev).add(person.id),
    );
  }
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

        <FindByPhone
          id="new-group-phone"
          excluded={excluded}
          onFound={addFound}
        />
        <PeoplePicker
          people={people}
          picked={picked}
          onToggle={toggle}
          // you are one of the members too
          max={GROUP_MEMBERS_MAX - 1}
          emptyText="No chats yet: find people by their phone number above."
        />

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
