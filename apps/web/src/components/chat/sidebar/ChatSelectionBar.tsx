import type { ChatSelectionBarProps } from './types';

// Select mode's bar at the bottom of the chat list (above the tabs): Select
// all / Deselect all, and Delete (off until something is picked)
export function ChatSelectionBar({
  count,
  allSelected,
  onToggleAll,
  onDelete,
}: ChatSelectionBarProps) {
  return (
    <div className="flex items-center justify-between border-t border-line px-4 py-2">
      <button
        type="button"
        onClick={onToggleAll}
        className="cursor-pointer rounded-md px-1 py-1 text-sm font-medium text-accent hover:text-accent-hover"
      >
        {allSelected ? 'Deselect all' : 'Select all'}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={count === 0}
        className="flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-1 text-sm font-medium text-danger hover:text-danger-hover disabled:cursor-default disabled:text-faint"
      >
        Delete
      </button>
    </div>
  );
}
