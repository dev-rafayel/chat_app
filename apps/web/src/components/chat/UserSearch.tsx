import { useState, useEffect } from 'react';
import type { SearchUser } from '@/lib/types';
import { useDebounce } from '@/lib/hooks/useDebounce';
import { useAuth } from '@/context/AuthProvider';
import { searchUsers } from '@/lib/api';
import type { UserSearchProps } from './types';


export function UserSearch({ onSelect }: UserSearchProps) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ query: string; users: SearchUser[] } | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);

  const debounced = useDebounce(query.trim(), 300);
  const { accessToken } = useAuth();

  useEffect(() => {
    if (!debounced || !accessToken) return; // nothing to fetch

    let cancelled = false;

    searchUsers(accessToken, debounced)
      .then((data) => {
        if (!cancelled) setResult({ query: debounced, users: data.users });
      })
      .catch(() => {
        if (!cancelled) setFailedQuery(debounced);
      });

    return () => {
      cancelled = true;
    };
  }, [debounced, accessToken]);

  const status: 'idle' | 'loading' | 'error' | 'done' = !debounced
    ? 'idle'
    : result?.query === debounced
      ? 'done'
      : failedQuery === debounced
        ? 'error'
        : 'loading';
  const users = status === 'done' ? result!.users : [];

  function handleSelect(user: SearchUser) {
    onSelect(user);
    setQuery(''); // clear the box once someone is picked
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search users…"
        className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
      />

      {status === 'loading' && (
        <p className="px-1 text-sm text-zinc-500">Searching…</p>
      )}

      {status === 'error' && (
        <p className="px-1 text-sm text-red-600">
          Couldn&apos;t search, try again
        </p>
      )}

      {status === 'done' && users.length === 0 && (
        <p className="px-1 text-sm text-zinc-500">No users found</p>
      )}

      {users.length > 0 && (
        <ul className="flex flex-col">
          {users.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => handleSelect(user)}
                className="flex w-full flex-col items-start rounded-md px-3 py-2 text-left hover:bg-zinc-100"
              >
                <span className="text-sm font-semibold">
                  {user.displayName}
                </span>
                <span className="text-xs text-zinc-500">@{user.username}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
