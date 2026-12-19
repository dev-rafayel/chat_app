import { MESSAGE_SEARCH_QUERY_MAX } from '@/constants';
import type { MessageSearchBarProps } from '../types';

// Under the chat header while searching: the text, "2 of 12", ↑ older,
// ↓ newer, ×. Enter = older (going back in time), Shift+Enter = newer,
// Escape closes
export function MessageSearchBar({
  query,
  onQueryChange,
  count,
  more,
  index,
  loading,
  error,
  onOlder,
  onNewer,
  onClose,
}: MessageSearchBarProps) {
  const text = query.trim();
  const status = !text
    ? ''
    : loading
      ? 'Searching…'
      : error
        ? error
        : count === 0
          ? 'No results'
          : `${index + 1} of ${count}${more ? '+' : ''}`;

  return (
    <div className="flex items-center gap-2 border-b border-zinc-200 bg-white px-6 py-2">
      <input
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.shiftKey) onNewer();
            else onOlder();
          }
        }}
        maxLength={MESSAGE_SEARCH_QUERY_MAX}
        placeholder="Search in this chat"
        aria-label="Search in this chat"
        autoFocus
        className="min-w-0 flex-1 rounded-md border border-zinc-300 px-3 py-1.5 text-sm outline-none focus:border-zinc-900"
      />
      <span
        aria-live="polite"
        className={`shrink-0 text-xs ${error ? 'text-red-600' : 'text-zinc-500'}`}
      >
        {status}
      </span>
      <button
        type="button"
        onClick={onOlder}
        disabled={index + 1 >= count}
        aria-label="Older match"
        title="Older match (Enter)"
        className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
      >
        ↑
      </button>
      <button
        type="button"
        onClick={onNewer}
        disabled={index === 0}
        aria-label="Newer match"
        title="Newer match (Shift+Enter)"
        className="rounded-md px-2 py-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30"
      >
        ↓
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close search"
        title="Close search (Esc)"
        className="rounded-md px-2 py-1 text-zinc-500 hover:bg-zinc-100"
      >
        ×
      </button>
    </div>
  );
}
