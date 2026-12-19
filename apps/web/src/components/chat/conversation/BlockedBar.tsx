import { blocks } from '@/lib/stores/people';
import type { BlockedBarProps } from './types';
import { BLOCKED_BAR_TEXT } from './constants';

// In place of the composer while you have blocked this person
export function BlockedBar({ userId }: BlockedBarProps) {
  return (
    <div className="flex items-center justify-center gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-4 text-sm text-zinc-600">
      {BLOCKED_BAR_TEXT}
      <button
        type="button"
        onClick={() => blocks.change(userId, false)}
        className="rounded-md px-2 py-1 font-medium text-blue-600 hover:bg-blue-50"
      >
        Unblock
      </button>
    </div>
  );
}
