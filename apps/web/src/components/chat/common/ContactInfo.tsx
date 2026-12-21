'use client';

import { useEffect, useRef, useState } from 'react';
import { displayPhone } from '@/lib/auth/phone';
import { formatBirthday } from '@/lib/birthday/birthday';
import { nameOf } from '@/lib/users';
import { Avatar } from './Avatar';
import { ContactActions } from './ContactActions';
import { CopyIcon, CheckIcon } from '../icons/LineIcons';
import type { ContactInfoProps, ContactInfoRowProps } from './types';

// A person's info, like WhatsApp's "Contact info": it takes the place of
// the open chat on the right (the whole screen on phones). The big photo,
// the name, online / last seen, Message / More (ContactActions), then their
// details: @username, their phone number and birthday (each only if their
// Privacy shows it); username and phone have a copy button. Opened
// from a direct chat's header, or from a member in a group's info (← goes
// back there). Closes with ← or Escape
export function ContactInfo({
  person,
  status,
  online,
  item,
  onMessage,
  onClose,
}: ContactInfoProps) {
  // the More menu or an "are you sure?" is open: Escape closes only that
  const [overlay, setOverlay] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !overlay) onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, overlay]);

  const name = nameOf(person);
  const username = `@${person.username}`;
  const birthday = formatBirthday({
    birthDay: person.birthDay ?? null,
    birthMonth: person.birthMonth ?? null,
    birthYear: person.birthYear ?? null,
  });

  return (
    <section
      aria-labelledby="contact-info-title"
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="flex items-center gap-2 border-b border-line bg-surface px-3 py-3 md:px-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to chat"
          className="-ml-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-fill"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <h2 className="text-sm font-semibold">Contact info</h2>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-8">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <Avatar
            id={person.id}
            name={name}
            size="lg"
            src={person.avatarUrl}
            online={online}
          />
          <h3
            id="contact-info-title"
            className="mt-4 max-w-full truncate text-2xl font-semibold"
          >
            {name}
          </h3>
          {/* status falls back to @username when nothing is known: it's in
              the details below already */}
          {!person.deleted && status !== username && (
            <p className="mt-1 text-sm text-muted">{status}</p>
          )}
        </div>

        <ContactActions
          person={person}
          item={item}
          onMessage={onMessage}
          onOverlayChange={setOverlay}
        />

        {/* a deleted account has no details left */}
        {!person.deleted && (
          <dl className="mx-auto mt-6 flex max-w-md flex-col divide-y divide-line rounded-xl border border-line bg-surface">
            <ContactInfoRow label="Username" value={username} copy />
            {person.phone && (
              <ContactInfoRow
                label="Phone"
                value={displayPhone(person.phone)}
                copy
              />
            )}
            {birthday && <ContactInfoRow label="Birthday" value={birthday} />}
          </dl>
        )}
      </div>
    </section>
  );
}

// how long the copy button shows ✓ after a click
const COPIED_MS = 1500;

// one detail: what it is, the value under it (Telegram's style), and
// `copy`: a button on the right that puts the value on the clipboard
function ContactInfoRow({ label, value, copy }: ContactInfoRowProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return; // not allowed (e.g. not https): nothing to show
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="truncate text-sm text-fg">{value}</dd>
      </div>
      {copy && (
        <button
          type="button"
          onClick={() => void copyValue()}
          aria-label={copied ? 'Copied' : `Copy ${label.toLowerCase()}`}
          title={copied ? 'Copied' : 'Copy'}
          className={`flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-fill ${copied ? 'text-accent' : 'text-muted'}`}
        >
          {copied ? <CheckIcon className="size-5" /> : <CopyIcon />}
        </button>
      )}
    </div>
  );
}
