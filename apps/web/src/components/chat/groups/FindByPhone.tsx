'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthProvider';
import { PhoneField } from '@/components/auth/PhoneField';
import { findUserByPhone } from '@/lib/api';
import { ApiError } from '@/lib/apiError';
import { getErrorMessage, toFieldErrors } from '@/lib/formErrors';
import { errorContext, logger } from '@/lib/logger';
import type { FindByPhoneProps } from '../types';

// Someone to put in a group who isn't in your chats: found by their exact
// phone number (there's no browsing people, like New chat). Not a <form>:
// it sits inside New group's form, and forms can't nest. Enter finds.
export function FindByPhone({ id, excluded, onFound }: FindByPhoneProps) {
  const { accessToken } = useAuth();
  const [phone, setPhone] = useState('');
  // a new key = an empty field again (PhoneField keeps its own inputs)
  const [fieldKey, setFieldKey] = useState(0);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);

  async function find() {
    if (!accessToken || phone.trim().length < 2 || finding) return;
    setFinding(true);
    setError(undefined);
    setNotice(null);
    try {
      const { user } = await findUserByPhone(accessToken, phone);
      const why = excluded.get(user.id);
      if (why) {
        setNotice(why); // "That's you" / "Already in the group"
        return;
      }
      onFound(user);
      setPhone('');
      setFieldKey((k) => k + 1);
    } catch (err) {
      const fieldError = toFieldErrors<'phone'>(err).phone;
      if (fieldError)
        setError(fieldError); // 400: "Invalid phone number"
      else if (err instanceof ApiError && err.status === 404) {
        setNotice('No one has this number');
      } else {
        logger.warn('phone lookup failed', errorContext(err));
        setNotice(getErrorMessage(err));
      }
    } finally {
      setFinding(false);
    }
  }

  return (
    <div
      className="flex flex-col gap-2"
      onKeyDown={(e) => {
        // Enter here finds; it must not submit the form around it
        if (e.key === 'Enter') {
          e.preventDefault();
          void find();
        }
      }}
    >
      <PhoneField
        key={fieldKey}
        id={id}
        phone={phone}
        onPhoneChange={(value) => {
          setPhone(value);
          setError(undefined);
          setNotice(null);
        }}
        hint="Not in your chats? Add them by phone number"
        error={error}
      />
      <button
        type="button"
        onClick={() => void find()}
        disabled={finding || phone.trim().length < 2}
        className="h-9 cursor-pointer rounded-md border border-zinc-300 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {finding ? 'Finding…' : 'Find and add'}
      </button>
      {notice && <p className="px-1 text-sm text-zinc-500">{notice}</p>}
    </div>
  );
}
