import { CHAT_FILTERS } from '@/constants';
import type { ChatFiltersProps } from '../types';

// All · Unread · Favorites: one chip is selected at a time
export function ChatFilters({ active, onChange }: ChatFiltersProps) {
  return (
    <div className="mt-3 flex gap-2">
      {CHAT_FILTERS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={active === value}
          onClick={() => onChange(value)}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            active === value
              ? 'bg-indigo-600 text-white'
              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
