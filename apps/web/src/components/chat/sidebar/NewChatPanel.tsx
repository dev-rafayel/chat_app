'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { findUserByPhone } from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { PhoneField } from '@/components/auth/PhoneField';
import { GroupIcon } from '../icons/GroupIcon';
import { UserLabel } from '../common/UserLabel';
import type { NewChatPanelProps, Result } from '../types';

// "New chat": start a group, or find someone by their exact phone number,
// then open the chat. Replaces the chat list in the sidebar while open;
// ← goes back.
export function NewChatPanel({
  myId,
  onSelect,
  onNewGroup,
  onClose,
}: NewChatPanelProps) {
  const { accessToken } = useAuth();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [finding, setFinding] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  // typing again hides the previous answer: it was for another number
  function changePhone(value: string) {
    setPhone(value);
    setPhoneError(undefined);
    setResult(null);
  }

  async function handleFind(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!accessToken || !phone.trim()) return;

    setFinding(true);
    setPhoneError(undefined);
    setResult(null);
    try {
      const { user } = await findUserByPhone(accessToken, phone);
      setResult({ kind: 'found', user });
    } catch (err) {
      const fieldError = toFieldErrors<'phone'>(err).phone;
      if (fieldError) {
        setPhoneError(fieldError); // 400: "Invalid phone number"
      } else if (err instanceof ApiError && err.status === 404) {
        setResult({ kind: 'not-found' });
      } else {
        // not "not found": the lookup itself failed (server down, network)
        logger.warn('phone lookup failed', errorContext(err));
        setResult({ kind: 'error', message: getErrorMessage(err) });
      }
    } finally {
      setFinding(false);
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
        <h2 className="text-sm font-semibold">New chat</h2>
      </div>

      <button
        type="button"
        onClick={onNewGroup}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg bg-zinc-50 px-3 py-3 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-100"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-zinc-700 ring-1 ring-zinc-200">
          <GroupIcon className="h-5 w-5" />
        </span>
        New group
      </button>

      <form onSubmit={handleFind} className="flex flex-col gap-3">
        <PhoneField
          id="new-chat-phone"
          phone={phone}
          onPhoneChange={changePhone}
          hint="Their phone number, e.g. +374 91 234567"
          error={phoneError}
          autoFocus
        />
        <button
          type="submit"
          disabled={finding || phone.trim().length < 2}
          className="h-10 cursor-pointer rounded-md bg-zinc-900 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {finding ? 'Finding…' : 'Find'}
        </button>
      </form>

      {result?.kind === 'found' &&
        (result.user.id === myId ? (
          <p className="px-1 text-sm text-zinc-500">
            That&apos;s you. Enter someone else&apos;s number.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => onSelect(result.user)}
            className="flex w-full cursor-pointer items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-left hover:bg-zinc-50"
          >
            <UserLabel user={result.user} />
            <span className="text-sm font-medium text-indigo-700">Message</span>
          </button>
        ))}

      {result?.kind === 'not-found' && (
        <p className="px-1 text-sm text-zinc-500">
          No one with this number uses the app.
        </p>
      )}

      {result?.kind === 'error' && (
        <p className="px-1 text-sm text-red-600">{result.message}</p>
      )}
    </div>
  );
}
