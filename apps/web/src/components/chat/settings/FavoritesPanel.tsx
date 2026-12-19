'use client';

import { favorites } from '@/lib/stores/people';
import type { FavoritesPanelProps } from './types';
import { EMPTY_CHATS_TEXT } from '@/constants';
import { PanelHeader } from './PanelHeader';
import { PersonInfo } from '../common/PersonInfo';

// Your favorites, on the right side. Opened from the Settings tab.
// Click a person: their chat opens. Remove: off the list.
export function FavoritesPanel({
  people,
  onOpenChat,
  onClose,
}: FavoritesPanelProps) {
  return (
    <div className="flex flex-1 flex-col">
      <PanelHeader title="Favorites" onClose={onClose} />

      <div className="flex-1 overflow-y-auto p-4">
        {people.length === 0 ? (
          <p className="text-center text-sm text-zinc-500">
            {EMPTY_CHATS_TEXT.favorites}
          </p>
        ) : (
          <ul className="mx-auto flex max-w-md flex-col">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChat(person)}
                  className="flex min-w-0 flex-1 rounded-lg px-3 py-2 text-left hover:bg-zinc-50"
                >
                  <PersonInfo user={person} />
                </button>
                <button
                  type="button"
                  onClick={() => favorites.change(person.id, false)}
                  className="rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
