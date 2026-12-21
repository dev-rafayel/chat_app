'use client';

import { useState } from 'react';
import type { PeoplePickerProps } from './types';
import { GROUP_MEMBERS_MAX } from './constants';
import { matchesSearch } from '@/lib/users';
import { UserLabel } from '../common/UserLabel';
import { fieldClass } from '@/components/ui/styles';

// A checklist of people to put in a group (New group, Add members), with a
// search once the list is long. Stops at `max` picked.
export function PeoplePicker({
  people,
  picked,
  onToggle,
  max,
  emptyText,
}: PeoplePickerProps) {
  const [query, setQuery] = useState('');
  const shown = people.filter((p) => matchesSearch(p, query));
  const full = picked.size >= max;

  if (people.length === 0) {
    return <p className="px-1 text-sm text-muted">{emptyText}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between px-1">
        <span className="text-xs font-medium text-muted">People</span>
        <span className="text-xs text-faint">{picked.size} selected</span>
      </div>
      {people.length > 6 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people…"
          aria-label="Search people"
          className={`${fieldClass} py-2`}
        />
      )}
      <ul className="flex flex-col">
        {shown.map((person) => {
          const on = picked.has(person.id);
          return (
            <li key={person.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-fill ${
                  !on && full ? 'cursor-not-allowed opacity-50' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!on && full}
                  onChange={() => onToggle(person.id)}
                  className="h-4 w-4 accent-accent"
                />
                <UserLabel user={person} />
              </label>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="px-2 text-sm text-muted">No one matches</li>
        )}
      </ul>
      {full && (
        <p className="px-1 text-xs text-muted">
          A group can have up to {GROUP_MEMBERS_MAX} people.
        </p>
      )}
    </div>
  );
}
