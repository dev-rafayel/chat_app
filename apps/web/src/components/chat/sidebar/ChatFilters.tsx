import type { ChatFiltersProps } from './types';
import { CHAT_FILTERS } from './constants';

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
              ? 'bg-accent-soft text-accent'
              : 'bg-fill text-secondary hover:bg-fill-strong'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
