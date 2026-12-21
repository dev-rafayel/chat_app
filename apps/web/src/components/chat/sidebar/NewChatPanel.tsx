'use client';

import { Children, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { findUserByPhone } from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { matchesSearch, nameOf } from '@/lib/users';
import type { SearchUser } from '@/lib/types';
import { GroupIcon } from '../icons/GroupIcon';
import { SearchIcon } from '../icons/LineIcons';
import { Avatar } from '../common/Avatar';
import { PhoneSearch } from './PhoneSearch';
import type {
  ActionRowProps,
  NewChatPanelProps,
  NewChatSectionProps,
  PersonRowProps,
  PhoneLookupProps,
  Result,
} from './types';
import { NEW_CHAT_RECENT_COUNT } from './constants';

// "New chat", in place of the chat list: one search box over the people you
// have chats with (name or @username; nothing is sent) that also finds anyone
// by their exact phone number (+ and the country code: asked from the
// server). Then New group, Find by phone number (PhoneSearch: the country
// picker), your recent chats, and everyone A–Z with a letter index on the
// right. Cancel goes back.
export function NewChatPanel({
  myId,
  contacts,
  onSelect,
  onNewGroup,
  onClose,
}: NewChatPanelProps) {
  const { accessToken } = useAuth();
  const [query, setQuery] = useState('');
  const [finding, setFinding] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  // "Find by phone number" is open (the country picker + number)
  const [byPhone, setByPhone] = useState(false);
  // each letter's heading, for the index on the right
  const sections = useRef(new Map<string, HTMLElement>());

  const q = query.trim();
  const phone = phoneOf(q);
  const matches = q ? contacts.filter((u) => matchesSearch(u, q)) : [];
  const groups = groupByLetter(contacts);

  // typing again hides the last lookup: it was for another number
  function changeQuery(value: string) {
    setQuery(value);
    setResult(null);
  }

  async function find() {
    if (!accessToken || !phone || finding) return;
    setFinding(true);
    setResult(null);
    try {
      const { user } = await findUserByPhone(accessToken, phone);
      setResult({ kind: 'found', user });
    } catch (err) {
      const fieldError = toFieldErrors<'phone'>(err).phone;
      if (fieldError) {
        setResult({ kind: 'error', message: fieldError }); // "Invalid phone number"
      } else if (err instanceof ApiError && err.status === 404) {
        setResult({ kind: 'not-found' });
      } else {
        // the lookup itself failed (server down, network)
        logger.warn('phone lookup failed', errorContext(err));
        setResult({ kind: 'error', message: getErrorMessage(err) });
      }
    } finally {
      setFinding(false);
    }
  }

  if (byPhone) {
    return (
      <PhoneSearch
        myId={myId}
        onSelect={onSelect}
        onBack={() => setByPhone(false)}
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="relative flex items-center justify-center px-4 pt-4 pb-3">
        <h2 className="text-[15px] font-semibold">New chat</h2>
      </header>

      <form
        className="flex items-center gap-3 px-4 pb-3"
        onSubmit={(e) => {
          e.preventDefault(); // Enter: look the number up
          void find();
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-subtle px-3 ring-1 ring-line">
          <SearchIcon className="size-4 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault();
                changeQuery('');
              }
            }}
            placeholder="Name, number, @username"
            aria-label="Search people"
            autoFocus
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        {/* the way out: back to the chat list */}
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 cursor-pointer text-sm font-medium text-fg hover:text-secondary"
        >
          Cancel
        </button>
      </form>

      {/* the list scrolls; the letter index stays on the right */}
      <div className="relative min-h-0 flex-1">
        <div className="h-full overflow-y-auto pr-7 pb-4 pl-4">
          {q ? (
            <>
              {phone && (
                <PhoneLookup
                  phone={phone}
                  finding={finding}
                  result={result}
                  myId={myId}
                  onFind={() => void find()}
                  onSelect={onSelect}
                />
              )}
              {!phone && /^\d[\d\s()-]{5,}$/.test(q) && (
                <p className="px-1 pb-3 text-sm text-muted">
                  To find a number, start with + and the country code, e.g. +374
                  91 234567
                </p>
              )}
              {matches.length > 0 ? (
                <Section title="Your chats">
                  {matches.map((u) => (
                    <PersonRow key={u.id} user={u} onSelect={onSelect} />
                  ))}
                </Section>
              ) : (
                !phone && (
                  <p className="px-1 pt-2 text-sm text-muted">
                    No one in your chats matches. Search a phone number to find
                    someone new.
                  </p>
                )
              )}
            </>
          ) : (
            <>
              <Card>
                <ActionRow
                  icon={<GroupIcon className="size-6" />}
                  onClick={onNewGroup}
                >
                  New group
                </ActionRow>
                <ActionRow
                  icon={<PhoneIcon />}
                  onClick={() => setByPhone(true)}
                >
                  Find by phone number
                </ActionRow>
              </Card>

              {contacts.length > 0 && (
                <Section title="Recent">
                  {contacts.slice(0, NEW_CHAT_RECENT_COUNT).map((u) => (
                    <PersonRow key={u.id} user={u} onSelect={onSelect} />
                  ))}
                </Section>
              )}

              {groups.map(([letter, people]) => (
                <Section
                  key={letter}
                  title={letter}
                  headingRef={(el) => {
                    if (el) sections.current.set(letter, el);
                    else sections.current.delete(letter);
                  }}
                >
                  {people.map((u) => (
                    <PersonRow key={u.id} user={u} onSelect={onSelect} />
                  ))}
                </Section>
              ))}

              {contacts.length === 0 && (
                <p className="px-1 pt-5 text-sm text-muted">
                  No chats yet. Find someone by their phone number.
                </p>
              )}
            </>
          )}
        </div>

        {/* A · C · E …: jumps to that letter */}
        {!q && groups.length > 1 && (
          <nav
            aria-label="Jump to letter"
            className="absolute top-0 right-1 bottom-0 flex flex-col items-center justify-center gap-0.5"
          >
            {groups.map(([letter], i) => (
              <span key={letter} className="flex flex-col items-center gap-0.5">
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className="size-1 rounded-full bg-accent/70"
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    sections.current
                      .get(letter)
                      ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                  }
                  className="w-5 cursor-pointer rounded text-center text-[11px] leading-4 font-semibold text-accent hover:bg-accent-soft"
                >
                  {letter}
                </button>
              </span>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

// the typed number's lookup: a row to search it, then who it is
function PhoneLookup({
  phone,
  finding,
  result,
  myId,
  onFind,
  onSelect,
}: PhoneLookupProps) {
  return (
    <div className="pb-3">
      {result?.kind === 'found' ? (
        result.user.id === myId ? (
          <p className="px-1 text-sm text-muted">
            That&apos;s you. Enter someone else&apos;s number.
          </p>
        ) : (
          <Card>
            <PersonRow user={result.user} onSelect={onSelect} />
          </Card>
        )
      ) : (
        <Card>
          <ActionRow icon={<PhoneIcon />} onClick={onFind} disabled={finding}>
            {finding ? 'Finding…' : `Find ${phone}`}
          </ActionRow>
        </Card>
      )}
      {result?.kind === 'not-found' && (
        <p className="px-1 pt-2 text-sm text-muted">
          No one with this number uses the app.
        </p>
      )}
      {result?.kind === 'error' && (
        <p className="px-1 pt-2 text-sm text-danger">{result.message}</p>
      )}
    </div>
  );
}

// a gray heading over a rounded card of rows
function Section({ title, headingRef, children }: NewChatSectionProps) {
  return (
    <section className="pt-5">
      <h3
        ref={headingRef}
        className="scroll-mt-2 px-3 pb-2 text-sm font-semibold text-muted"
      >
        {title}
      </h3>
      <Card>{children}</Card>
    </section>
  );
}

// rows in one rounded box, a thin line between them that starts where
// the text does (not under the avatar or icon)
function Card({ children }: { children: React.ReactNode }) {
  return (
    <ul className="overflow-hidden rounded-xl bg-subtle">
      {Children.toArray(children).map((row, i) => (
        <li
          key={i}
          className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-16 not-first:before:h-px not-first:before:bg-line"
        >
          {row}
        </li>
      ))}
    </ul>
  );
}

function ActionRow({ icon, onClick, disabled, children }: ActionRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex w-full cursor-pointer items-center gap-4 px-3 py-3 text-left text-[15px] text-fg hover:bg-fill disabled:cursor-default disabled:opacity-60"
    >
      <span className="flex w-9 shrink-0 justify-center text-accent">
        {icon}
      </span>
      {children}
    </button>
  );
}

function PersonRow({ user, onSelect }: PersonRowProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(user)}
      className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-fill"
    >
      <Avatar id={user.id} name={nameOf(user)} size="sm" src={user.avatarUrl} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] text-fg">{nameOf(user)}</span>
        <span className="truncate text-xs text-muted">@{user.username}</span>
      </span>
    </button>
  );
}

// "+374 91 234567" (+ and at least 7 digits): a number to look up
function phoneOf(q: string): string | null {
  if (!/^\+[\d\s()-]+$/.test(q)) return null;
  return q.replace(/\D/g, '').length >= 7 ? q : null;
}

// everyone A–Z under the first letter of their name; a name that doesn't
// start with a letter goes under #, at the end
function groupByLetter(people: SearchUser[]): [string, SearchUser[]][] {
  const byLetter = new Map<string, SearchUser[]>();
  const sorted = [...people].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' }),
  );
  for (const u of sorted) {
    const first = [...nameOf(u)][0]?.toUpperCase() ?? '';
    const letter = /\p{L}/u.test(first) ? first : '#';
    byLetter.set(letter, [...(byLetter.get(letter) ?? []), u]);
  }
  return [...byLetter].sort(([a], [b]) =>
    a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b),
  );
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}
