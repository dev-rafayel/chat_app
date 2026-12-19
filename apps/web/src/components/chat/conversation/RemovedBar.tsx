import { REMOVED_BAR_TEXT } from '@/constants';
import type { RemovedBarProps } from '../types';

// In place of the composer in a group the admin removed you from: you can
// read what was there until then, nothing more
export function RemovedBar({ onDelete }: RemovedBarProps) {
  return (
    <div className="flex items-center justify-center gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-4 text-sm text-zinc-600">
      {REMOVED_BAR_TEXT}
      <button
        type="button"
        onClick={onDelete}
        className="cursor-pointer rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
      >
        Delete chat
      </button>
    </div>
  );
}
