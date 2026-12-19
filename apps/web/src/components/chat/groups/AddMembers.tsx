'use client';

import { useState } from 'react';
import type { SearchUser } from '@/lib/types';
import type { AddMembersProps } from './types';
import { GROUP_MEMBERS_MAX } from './constants';
import { FindByPhone } from './FindByPhone';
import { PeoplePicker } from './PeoplePicker';

// "Add members" in the group info dialog (admins): tick people from your
// chats, or find someone by phone number. The error above Add is the
// dialog's
export function AddMembers({
  conversation,
  busy,
  run,
  actions,
  myId,
  contacts,
  onDone,
  error,
}: AddMembersProps) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // people found by phone (not in your chats): listed first, ticked
  const [found, setFound] = useState<SearchUser[]>([]);
  const room = GROUP_MEMBERS_MAX - conversation.memberIds.length;
  const members = new Set(conversation.memberIds);
  const addable = [
    ...found,
    ...contacts.filter((c) => !found.some((f) => f.id === c.id)),
  ].filter((c) => !members.has(c.id));
  const excluded = new Map(
    conversation.memberIds.map((id) => [
      id,
      id === myId ? "That's you" : 'Already in the group',
    ]),
  );

  function addFound(person: SearchUser) {
    setFound((prev) => [person, ...prev.filter((p) => p.id !== person.id)]);
    setPicked((prev) =>
      prev.size >= room ? prev : new Set(prev).add(person.id),
    );
  }

  function toggle(userId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  async function add() {
    const ok = await run(
      'add',
      () => actions.onAddMembers([...picked]),
      "Couldn't add them. Try again.",
    );
    if (ok) onDone();
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-2">
        <FindByPhone
          id="add-members-phone"
          excluded={excluded}
          onFound={addFound}
        />
        <PeoplePicker
          people={addable}
          picked={picked}
          onToggle={toggle}
          max={room}
          emptyText="Everyone from your chats is already here. Find someone else by phone number above."
        />
      </div>
      <footer className="border-t border-zinc-200 p-3">
        {error && (
          <p className="pb-2 text-center text-sm text-red-600">{error}</p>
        )}
        <button
          type="button"
          onClick={add}
          disabled={picked.size === 0 || busy !== null}
          className="h-10 w-full cursor-pointer rounded-lg bg-zinc-900 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy === 'add'
            ? 'Adding…'
            : picked.size > 1
              ? `Add ${picked.size} people`
              : 'Add'}
        </button>
      </footer>
    </>
  );
}
