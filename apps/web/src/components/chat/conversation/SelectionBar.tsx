import type { SelectionBarProps } from './types';
import { SELECTED_TEXT } from './constants';
import { CloseIcon, CopyIcon } from '../icons/LineIcons';
import { TrashIcon } from '../icons/TrashIcon';

// Select mode's bar, where the message box was: ✕ (stop selecting), how
// many are selected, Copy and Delete. Same box as the composer
export function SelectionBar({
  count,
  onCancel,
  onCopy,
  onDelete,
}: SelectionBarProps) {
  return (
    <div className="border-t border-line bg-surface px-4 py-3">
      <div className="flex items-center gap-2 rounded-2xl bg-subtle py-1.5 pr-1.5 pl-1.5 ring-1 ring-line">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel selection"
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-fill hover:text-fg"
        >
          <CloseIcon />
        </button>
        <span aria-live="polite" className="flex-1 text-[15px] font-medium">
          {SELECTED_TEXT(count)}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-medium text-secondary hover:bg-fill hover:text-fg"
        >
          <CopyIcon />
          Copy
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-10 cursor-pointer items-center gap-2 rounded-full bg-bubble-mine px-4 text-[15px] font-medium text-white hover:brightness-110"
        >
          <TrashIcon />
          Delete
        </button>
      </div>
    </div>
  );
}
