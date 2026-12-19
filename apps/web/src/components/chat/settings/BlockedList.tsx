'use client';

import { useEffect, useState } from 'react';
import { blocks } from '@/lib/stores/people';
import { getUsersByIds } from '@/lib/api';
import { errorContext, logger } from '@/lib/logger';
import type { SearchUser } from '@/lib/types';
import type { BlockedListProps } from './types';
import { NO_BLOCKED_TEXT } from './constants';
import { PersonInfo } from '../common/PersonInfo';

// Settings → Privacy → Blocked: the people you blocked, with Unblock.
// Names are loaded from auth by id (a blocked person may have no chat).
export function BlockedList({ accessToken }: BlockedListProps) {
  const ids = blocks.useIds();
  const [people, setPeople] = useState<Map<string, SearchUser>>(new Map());
  const missing = [...ids].filter((id) => !people.has(id));
  const missingKey = missing.join(',');

  // load only the ones we don't have yet (a newly blocked person)
  useEffect(() => {
    if (!missingKey) return;
    getUsersByIds(accessToken, missingKey.split(','))
      .then(({ users }) =>
        setPeople((prev) => {
          const next = new Map(prev);
          for (const u of users) next.set(u.id, u);
          return next;
        }),
      )
      .catch((err) => logger.warn('blocked names failed', errorContext(err)));
  }, [accessToken, missingKey]);

  // in the order of ids (newest first); not loaded yet: left out for now
  const shown = [...ids].flatMap((id) => {
    const person = people.get(id);
    return person ? [person] : [];
  });

  return (
    <section className="mx-auto mt-6 max-w-md">
      <h3 className="px-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
        Blocked ({ids.size})
      </h3>
      {ids.size === 0 ? (
        <p className="mt-2 px-1 text-sm text-zinc-500">{NO_BLOCKED_TEXT}</p>
      ) : (
        <ul className="mt-2 flex flex-col rounded-lg border border-zinc-200">
          {shown.map((person) => (
            <li key={person.id} className="flex items-center gap-2 px-3 py-2">
              <span className="flex min-w-0 flex-1">
                <PersonInfo user={person} />
              </span>
              <button
                type="button"
                onClick={() => blocks.change(person.id, false)}
                className="rounded-md px-2 py-1 text-xs text-blue-600 hover:bg-blue-50"
              >
                Unblock
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
