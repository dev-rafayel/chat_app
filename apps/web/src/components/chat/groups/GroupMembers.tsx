'use client';

import { useState } from 'react';
import { matchesSearch, nameOf } from '@/lib/users';
import type { SearchUser } from '@/lib/types';
import type { GroupMembersProps } from './types';
import { REMOVE_MEMBER_CONFIRM_TEXTS } from './constants';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

import { PersonInfo } from '../common/PersonInfo';
import { fieldClass } from '@/components/ui/styles';

// The group info dialog's member list: searchable, you first, then the
// admins, then everyone by name. A click opens their page. "Add members"
// for whoever may add (canAdd); admins also get Make / Dismiss admin and Remove
export function GroupMembers({
  conversation,
  isAdmin,
  canAdd,
  busy,
  run,
  clearError,
  actions,
  people,
  myId,
  onOpenUser,
  statusOf,
  onAdd,
}: GroupMembersProps) {
  const [query, setQuery] = useState('');
  const admins = new Set(conversation.adminIds);
  const rank = (id: string) => (id === myId ? 0 : admins.has(id) ? 1 : 2);
  const members = conversation.memberIds
    .map((id) => ({ id, person: people.get(id) ?? null }))
    .filter(
      ({ person }) => !query.trim() || (person && matchesSearch(person, query)),
    )
    .sort(
      (a, b) =>
        rank(a.id) - rank(b.id) ||
        sortName(a.person).localeCompare(sortName(b.person)),
    );

  // another member: Make admin (no confirm: it adds a right, nobody loses
  // anything); another admin: Dismiss (no confirm either: making them
  // admin again undoes it)
  function toggleAdmin(person: SearchUser, userId: string) {
    const who = nameOf(person);
    void (admins.has(userId)
      ? run(
          `admin:${userId}`,
          () => actions.onDismissAdmin(userId),
          `Couldn't dismiss ${who} as admin. Try again.`,
        )
      : run(
          `admin:${userId}`,
          () => actions.onMakeAdmin(userId),
          `Couldn't make ${who} an admin. Try again.`,
        ));
  }

  // "Remove Ann?" is asked about this member
  const [removing, setRemoving] = useState<{
    person: SearchUser | null;
    userId: string;
  } | null>(null);
  const removingName = removing?.person
    ? nameOf(removing.person)
    : 'this person';

  function remove(person: SearchUser | null, userId: string) {
    const who = person ? nameOf(person) : 'this person';
    void run(
      userId,
      () => actions.onRemoveMember(userId),
      `Couldn't remove ${who}. Try again.`,
    );
  }

  return (
    <>
      <div className="px-4 pb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search members…"
          aria-label="Search members"
          autoFocus
          className={`w-full ${fieldClass} py-2`}
        />
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-2">
        {canAdd && !query.trim() && (
          <li>
            <button
              type="button"
              onClick={() => {
                clearError();
                onAdd();
              }}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left text-sm font-medium text-fg hover:bg-subtle"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill text-lg text-secondary">
                +
              </span>
              Add members
            </button>
          </li>
        )}
        {members.map(({ id, person }) => (
          <li key={id} className="flex items-center gap-1">
            {person ? (
              <button
                type="button"
                onClick={() => onOpenUser(id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-subtle"
              >
                <PersonInfo
                  user={person}
                  subtitle={id === myId ? 'online' : statusOf(person)}
                />
                <span className="flex shrink-0 items-center gap-1.5 text-xs">
                  {admins.has(id) && (
                    <span className="rounded-full bg-fill px-2 py-0.5 font-medium text-secondary">
                      Admin
                    </span>
                  )}
                  {id === myId && <span className="text-faint">You</span>}
                </span>
              </button>
            ) : (
              // not loaded (or the account was deleted): nothing to open
              <span className="flex-1 px-2 py-2 text-sm text-muted italic">
                Unknown user
              </span>
            )}
            {isAdmin && id !== myId && person && (
              <button
                type="button"
                onClick={() => toggleAdmin(person, id)}
                disabled={busy !== null}
                className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs text-secondary hover:bg-fill disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === `admin:${id}`
                  ? 'Saving…'
                  : admins.has(id)
                    ? 'Dismiss admin'
                    : 'Make admin'}
              </button>
            )}
            {isAdmin && id !== myId && (
              <button
                type="button"
                onClick={() => setRemoving({ person, userId: id })}
                disabled={busy !== null}
                className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs text-danger hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === id ? 'Removing…' : 'Remove'}
              </button>
            )}
          </li>
        ))}
        {members.length === 0 && (
          <li className="px-2 py-3 text-center text-sm text-muted">
            No members match
          </li>
        )}
      </ul>
      {removing && (
        <ConfirmDialog
          title={REMOVE_MEMBER_CONFIRM_TEXTS(removingName)[0]}
          text={REMOVE_MEMBER_CONFIRM_TEXTS(removingName)[1]}
          confirmLabel={REMOVE_MEMBER_CONFIRM_TEXTS(removingName)[2]}
          onConfirm={() => remove(removing.person, removing.userId)}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}

// unknown people sort last
function sortName(person: SearchUser | null): string {
  return person ? nameOf(person).toLowerCase() : '￿';
}
