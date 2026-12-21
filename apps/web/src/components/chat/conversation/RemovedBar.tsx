import type { RemovedBarProps } from './types';
import { REMOVED_BAR_TEXT } from '@/constants';

// In place of the composer in a group the admin removed you from: you can
// read what was there until then, nothing more
export function RemovedBar({ onDelete }: RemovedBarProps) {
  return (
    <div className="flex items-center justify-center gap-3 border-t border-line bg-subtle px-6 py-4 text-sm text-secondary">
      {REMOVED_BAR_TEXT}
      <button
        type="button"
        onClick={onDelete}
        className="cursor-pointer rounded-md px-2 py-1 font-medium text-danger hover:bg-danger-soft"
      >
        Delete chat
      </button>
    </div>
  );
}
