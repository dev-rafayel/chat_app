import { setMuted, useConversationsStore } from '@/lib/stores/conversations';
import { BellIcon } from '../icons/BellIcon';
import type { AdminsOnlyBarProps } from './types';

// In place of the composer in a group where only admins can send, for the
// members who aren't one (they can still read, react and see pins): one
// button, Mute / Unmute, like a channel's. No "are you sure?": a click
// undoes it
export function AdminsOnlyBar({ conversationId }: AdminsOnlyBarProps) {
  const muted = useConversationsStore(
    (s) =>
      s.items?.find((i) => i.conversation.id === conversationId)?.conversation
        .muted ?? false,
  );
  return (
    <div className="border-t border-line bg-surface px-4 py-3">
      <button
        type="button"
        onClick={() => void setMuted(conversationId, !muted)}
        aria-pressed={muted}
        // eases its hover color and dips a little when pressed
        className="flex w-full cursor-pointer items-center justify-center rounded-2xl py-3 text-[15px] font-medium text-accent transition-[background-color,transform] duration-200 ease-out hover:bg-fill active:scale-[0.98]"
      >
        {/* a new key on each change: the bell and the word fade and slide
            in again (swap-in, globals.css) instead of just switching */}
        <span key={String(muted)} className="swap-in flex items-center gap-2">
          <BellIcon off={!muted} />
          {muted ? 'Unmute' : 'Mute'}
        </span>
      </button>
    </div>
  );
}
