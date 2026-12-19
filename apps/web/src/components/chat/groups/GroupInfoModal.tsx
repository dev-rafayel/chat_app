'use client';

import { useEffect, useRef, useState } from 'react';
import type { GroupInfoModalProps } from './types';
import {
  GROUP_MEMBERS_MAX,
  REMOVE_GROUP_PHOTO_CONFIRM_TEXT,
  LEAVE_GROUP_CONFIRM_TEXT,
  REMOVE_MEMBER_CONFIRM_TEXT,
  GROUP_TITLE_MAX,
} from './constants';
import {
  DELETE_REMOVED_GROUP_CONFIRM_TEXT,
  REMOVED_BAR_TEXT,
} from '@/constants';
import { ApiError } from '@/lib/apiError';
import { PhotoPickError } from '@/lib/avatar/avatarPhoto';
import { matchesSearch, nameOf } from '@/lib/users';
import type { SearchUser } from '@/lib/types';
import { Avatar } from '../common/Avatar';
import { FindByPhone } from './FindByPhone';
import { PeoplePicker } from './PeoplePicker';
import { PersonInfo } from '../common/PersonInfo';

// A group's info in a dialog over the chat (opened with ⓘ in its header):
// its name, its members (searchable; click one to open their page) and
// "Leave group". Admins also get "Add members", Make / Dismiss admin and
// Remove.
// Closes with ×, Escape, or a click outside.
export function GroupInfoModal({
  conversation,
  people,
  myId,
  contacts,
  onOpenUser,
  statusOf,
  onAddMembers,
  onRemoveMember,
  onMakeAdmin,
  onDismissAdmin,
  onRename,
  onChangePhoto,
  onRemovePhoto,
  onLeave,
  onClose,
}: GroupInfoModalProps) {
  // 'add': the "Add members" checklist replaces the member list
  const [view, setView] = useState<'info' | 'add'>('info');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // what's being saved right now, one at a time: 'leave', 'add', or the id
  // of the member being removed
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // the title being typed (admin, after ✎), or null: not renaming
  const [draftTitle, setDraftTitle] = useState<string | null>(null);

  const admins = new Set(conversation.adminIds);
  const isAdmin = admins.has(myId);
  const memberSet = new Set(conversation.memberIds);
  // people found by phone (not in your chats): listed first, ticked
  const [found, setFound] = useState<SearchUser[]>([]);
  const addable = [
    ...found,
    ...contacts.filter((c) => !found.some((f) => f.id === c.id)),
  ].filter((c) => !memberSet.has(c.id));
  const excluded = new Map(
    conversation.memberIds.map((id) => [
      id,
      id === myId ? "That's you" : 'Already in the group',
    ]),
  );

  function addFound(person: SearchUser) {
    setFound((prev) => [person, ...prev.filter((p) => p.id !== person.id)]);
    setPicked((prev) =>
      prev.size >= GROUP_MEMBERS_MAX - conversation.memberIds.length
        ? prev
        : new Set(prev).add(person.id),
    );
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // you first, then the admins, then everyone by name; the search filters
  // by name/@username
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

  function rank(id: string) {
    if (id === myId) return 0;
    return admins.has(id) ? 1 : 2;
  }

  // runs one save; on failure shows `failText` and stays open
  async function run(
    what: string,
    action: () => Promise<void>,
    failText: string,
  ) {
    setBusy(what);
    setError(null);
    try {
      await action();
      return true;
    } catch (err) {
      // refused (e.g. "Some of these people can't be added"): say why;
      // anything else (network, 5xx): the generic text with "Try again"
      // a photo that can't be opened / too big: its own message too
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
  }

  async function handleRename() {
    const title = draftTitle?.trim() ?? '';
    if (!title || title === conversation.title) {
      setDraftTitle(null); // empty or unchanged: nothing to save
      return;
    }
    const ok = await run(
      'rename',
      () => onRename(title),
      "Couldn't rename the group. Try again.",
    );
    if (ok) setDraftTitle(null);
  }

  const photoInput = useRef<HTMLInputElement>(null);

  function handlePhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file again fires onChange again
    if (!file) return;
    void run(
      'photo',
      () => onChangePhoto(file),
      "Couldn't change the photo. Try again.",
    );
  }

  function handleRemovePhoto() {
    if (!window.confirm(REMOVE_GROUP_PHOTO_CONFIRM_TEXT)) return;
    void run('photo', onRemovePhoto, "Couldn't remove the photo. Try again.");
  }

  async function handleLeave() {
    // removed already: "leaving" only deletes it from your list
    const text = conversation.removed
      ? DELETE_REMOVED_GROUP_CONFIRM_TEXT
      : LEAVE_GROUP_CONFIRM_TEXT;
    if (!window.confirm(text)) return;
    await run('leave', onLeave, "Couldn't leave the group. Try again.");
  }

  async function handleMakeAdmin(person: SearchUser, userId: string) {
    // no confirm: it adds a right, nobody loses anything
    const who = nameOf(person);
    await run(
      `admin:${userId}`,
      () => onMakeAdmin(userId),
      `Couldn't make ${who} an admin. Try again.`,
    );
  }

  async function handleDismissAdmin(person: SearchUser, userId: string) {
    // no confirm, like Make admin: making them admin again undoes it
    const who = nameOf(person);
    await run(
      `admin:${userId}`,
      () => onDismissAdmin(userId),
      `Couldn't dismiss ${who} as admin. Try again.`,
    );
  }

  async function handleRemove(person: SearchUser | null, userId: string) {
    const who = person ? nameOf(person) : 'this person';
    if (!window.confirm(REMOVE_MEMBER_CONFIRM_TEXT(who))) return;
    await run(
      userId,
      () => onRemoveMember(userId),
      `Couldn't remove ${who}. Try again.`,
    );
  }

  async function handleAdd() {
    const ok = await run(
      'add',
      () => onAddMembers([...picked]),
      "Couldn't add them. Try again.",
    );
    if (ok) {
      setPicked(new Set());
      setView('info');
    }
  }

  function toggle(userId: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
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
            onClick={onClose}
            aria-label="Close group info"
            className="absolute top-3 right-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-lg leading-none text-zinc-500 hover:bg-zinc-200"
          >
            ×
          </button>
        </header>

        {view === 'add' ? (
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
                max={GROUP_MEMBERS_MAX - conversation.memberIds.length}
                emptyText="Everyone from your chats is already here. Find someone else by phone number above."
              />
            </div>
            <footer className="border-t border-zinc-200 p-3">
              {error && (
                <p className="pb-2 text-center text-sm text-red-600">{error}</p>
              )}
              <button
                type="button"
                onClick={handleAdd}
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
        ) : (
          <>
            <div className="flex flex-col items-center gap-1 px-4 pb-4 text-center">
              {isAdmin ? (
                // admins: the photo is a button that picks a new one
                <>
                  <button
                    type="button"
                    onClick={() => photoInput.current?.click()}
                    disabled={busy !== null}
                    aria-label="Change group photo"
                    title="Change group photo"
                    className={`mb-1 cursor-pointer rounded-full transition-opacity hover:opacity-90 ${
                      busy === 'photo' ? 'opacity-50' : ''
                    }`}
                  >
                    <Avatar
                      name={conversation.title}
                      size="lg"
                      group
                      src={conversation.avatarUrl}
                    />
                  </button>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoPicked}
                  />
                  <span className="mb-1 flex gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => photoInput.current?.click()}
                      disabled={busy !== null}
                      className="cursor-pointer rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                    >
                      {busy === 'photo'
                        ? 'Saving…'
                        : conversation.avatarUrl
                          ? 'Change photo'
                          : 'Add photo'}
                    </button>
                    {conversation.avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        disabled={busy !== null}
                        className="cursor-pointer rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </span>
                </>
              ) : (
                <span className="mb-1">
                  <Avatar
                    name={conversation.title}
                    size="lg"
                    group
                    src={conversation.avatarUrl}
                  />
                </span>
              )}
              {draftTitle !== null ? (
                <form
                  className="flex w-full max-w-xs items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRename();
                  }}
                >
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      // Escape cancels the rename, not the whole dialog
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setDraftTitle(null);
                      }
                    }}
                    maxLength={GROUP_TITLE_MAX}
                    aria-label="Group name"
                    autoFocus
                    className="min-w-0 flex-1 rounded-md border border-zinc-300 px-2 py-1 text-center text-sm font-semibold outline-none focus:border-zinc-900"
                  />
                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="cursor-pointer rounded-md bg-zinc-900 px-3 py-1 text-xs font-medium text-white disabled:opacity-40"
                  >
                    {busy === 'rename' ? 'Saving…' : 'Save'}
                  </button>
                </form>
              ) : (
                <div className="flex max-w-full items-center gap-1">
                  <h3 className="truncate text-base font-semibold text-zinc-900">
                    {conversation.title}
                  </h3>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setDraftTitle(conversation.title);
                      }}
                      aria-label="Rename group"
                      title="Rename group"
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                    >
                      ✎
                    </button>
                  )}
                </div>
              )}
              <p className="text-xs text-zinc-500">
                {conversation.removed
                  ? 'Not a member'
                  : `${conversation.memberIds.length} members`}
              </p>
            </div>

            {conversation.removed ? (
              // removed by the admin: who's in it now isn't yours to see
              <p className="px-4 pb-4 text-center text-sm text-zinc-500">
                {REMOVED_BAR_TEXT}
              </p>
            ) : (
              <>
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
                  {isAdmin && !query.trim() && (
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setView('add');
                        }}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-50"
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-lg text-zinc-600">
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
                          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-left hover:bg-zinc-50"
                        >
                          <PersonInfo
                            user={person}
                            subtitle={id === myId ? 'online' : statusOf(person)}
                          />
                          <span className="flex shrink-0 items-center gap-1.5 text-xs">
                            {admins.has(id) && (
                              <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-medium text-zinc-600">
                                Admin
                              </span>
                            )}
                            {id === myId && (
                              <span className="text-zinc-400">You</span>
                            )}
                          </span>
                        </button>
                      ) : (
                        // not loaded (or the account was deleted): nothing to open
                        <span className="flex-1 px-2 py-2 text-sm text-zinc-500 italic">
                          Unknown user
                        </span>
                      )}
                      {/* another member: Make admin; another admin: Dismiss */}
                      {isAdmin && id !== myId && person && (
                        <button
                          type="button"
                          onClick={() =>
                            admins.has(id)
                              ? handleDismissAdmin(person, id)
                              : handleMakeAdmin(person, id)
                          }
                          disabled={busy !== null}
                          className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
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
                          onClick={() => handleRemove(person, id)}
                          disabled={busy !== null}
                          className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busy === id ? 'Removing…' : 'Remove'}
                        </button>
                      )}
                    </li>
                  ))}
                  {members.length === 0 && (
                    <li className="px-2 py-3 text-center text-sm text-zinc-500">
                      No members match
                    </li>
                  )}
                </ul>
              </>
            )}

            <footer className="border-t border-zinc-200 p-3">
              {error && (
                <p className="pb-2 text-center text-sm text-red-600">{error}</p>
              )}
              <button
                type="button"
                onClick={handleLeave}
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

// unknown people sort last
function sortName(person: SearchUser | null): string {
  return person ? nameOf(person).toLowerCase() : '￿';
}
