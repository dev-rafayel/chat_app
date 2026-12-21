'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { findUserByPhone } from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import { nameOf } from '@/lib/users';
import { PhoneField } from '@/components/auth/PhoneField';
import { Avatar } from '../common/Avatar';
import type { PhoneSearchProps, Result } from './types';

// New chat → "Find by phone number": anyone who uses the app, by their exact
// number (the country picked from the list, then the number). Asked from
// the server; nobody can be browsed. ← goes back to New chat.
export function PhoneSearch({ myId, onSelect, onBack }: PhoneSearchProps) {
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
    if (!accessToken || phone.trim().length < 2 || finding) return;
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
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="relative flex items-center justify-center px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to new chat"
          className="absolute top-2.5 left-3 flex size-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-fill hover:text-fg"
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
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-[15px] font-semibold">Find by phone number</h2>
      </header>

      <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-4">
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
            className="h-10 cursor-pointer rounded-lg bg-accent text-sm font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {finding ? 'Finding…' : 'Find'}
          </button>
        </form>

        {result?.kind === 'found' &&
          (result.user.id === myId ? (
            <p className="px-1 text-sm text-muted">
              That&apos;s you. Enter someone else&apos;s number.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(result.user)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl bg-subtle px-3 py-2 text-left hover:bg-fill"
            >
              <Avatar
                id={result.user.id}
                name={nameOf(result.user)}
                size="sm"
                src={result.user.avatarUrl}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] text-fg">
                  {nameOf(result.user)}
                </span>
                <span className="truncate text-xs text-muted">
                  @{result.user.username}
                </span>
              </span>
              <span className="text-sm font-medium text-accent">Message</span>
            </button>
          ))}

        {result?.kind === 'not-found' && (
          <p className="px-1 text-sm text-muted">
            No one with this number uses the app.
          </p>
        )}

        {result?.kind === 'error' && (
          <p className="px-1 text-sm text-danger">{result.message}</p>
        )}
      </div>
    </div>
  );
}
