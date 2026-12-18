import type { ChatHeaderProps } from './types';
import { BLOCK_CONFIRM_TEXT } from '@/constants';
import { BellIcon } from './BellIcon';
import { BlockIcon } from './BlockIcon';
import { InfoIcon } from './InfoIcon';
import { StarIcon } from './StarIcon';

// top of the open chat: its name (a person, or a group's title), a status
// line under it; direct chats: the favorite star and Block; groups: ⓘ
export function ChatHeader({
  title,
  status,
  favorite,
  onToggleFavorite,
  blocked,
  onToggleBlock,
  infoOpen,
  onToggleInfo,
  muted,
  onToggleMute,
}: ChatHeaderProps) {
  // blocking asks first; unblocking doesn't (easy to undo)
  function handleBlock() {
    if (blocked || window.confirm(BLOCK_CONFIRM_TEXT)) onToggleBlock?.();
  }

  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="truncate text-xs text-zinc-500">{status}</span>
      </span>
      <span className="flex items-center">
        {/* any saved chat: notifications on / off */}
        {onToggleMute && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute' : 'Mute'}
            title={muted ? 'Unmute notifications' : 'Mute notifications'}
            className={`rounded-full p-2 hover:bg-zinc-100 ${
              muted ? 'text-zinc-900' : 'text-zinc-400'
            }`}
          >
            <BellIcon off={muted} />
          </button>
        )}
        {/* direct chats only: a group has no star and no Block */}
        {onToggleFavorite && onToggleBlock && (
          <span className="flex items-center">
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={favorite}
              aria-label={
                favorite ? 'Remove from favorites' : 'Add to favorites'
              }
              title={favorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`rounded-full p-2 hover:bg-zinc-100 ${
                favorite ? 'text-amber-500' : 'text-zinc-400'
              }`}
            >
              <StarIcon filled={!!favorite} />
            </button>
            <button
              type="button"
              onClick={handleBlock}
              aria-pressed={blocked}
              aria-label={blocked ? 'Unblock' : 'Block'}
              title={blocked ? 'Unblock' : 'Block'}
              className={`rounded-full p-2 hover:bg-zinc-100 ${
                blocked ? 'text-red-600' : 'text-zinc-400'
              }`}
            >
              <BlockIcon />
            </button>
          </span>
        )}
        {/* groups only: the group's info (its members) */}
        {onToggleInfo && (
          <button
            type="button"
            onClick={onToggleInfo}
            aria-pressed={infoOpen}
            aria-label={infoOpen ? 'Hide group info' : 'Group info'}
            title={infoOpen ? 'Hide group info' : 'Group info'}
            className={`rounded-full p-2 hover:bg-zinc-100 ${
              infoOpen ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-400'
            }`}
          >
            <InfoIcon />
          </button>
        )}
      </span>
    </header>
  );
}
