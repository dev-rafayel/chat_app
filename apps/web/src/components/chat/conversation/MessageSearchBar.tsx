import type { MessageSearchBarProps } from './types';
import { MESSAGE_SEARCH_QUERY_MAX } from './constants';
import { fieldClass } from '@/components/ui/styles';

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
    <div className="flex items-center gap-2 border-b border-line bg-surface px-6 py-2">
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
        className={`min-w-0 flex-1 ${fieldClass} py-1.5 text-sm`}
      />
      <span
        aria-live="polite"
        className={`shrink-0 text-xs ${error ? 'text-danger' : 'text-muted'}`}
      >
        {status}
      </span>
      <button
        type="button"
        onClick={onOlder}
        disabled={index + 1 >= count}
        aria-label="Older match"
        title="Older match (Enter)"
        className="rounded-md px-2 py-1 text-secondary hover:bg-fill disabled:opacity-30"
      >
        ↑
      </button>
      <button
        type="button"
        onClick={onNewer}
        disabled={index === 0}
        aria-label="Newer match"
        title="Newer match (Shift+Enter)"
        className="rounded-md px-2 py-1 text-secondary hover:bg-fill disabled:opacity-30"
      >
        ↓
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close search"
        title="Close search (Esc)"
        className="rounded-md px-2 py-1 text-muted hover:bg-fill"
      >
        ×
      </button>
    </div>
  );
}
