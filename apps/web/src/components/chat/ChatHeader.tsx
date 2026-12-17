import type { ChatHeaderProps } from './types';
import { nameOf } from '@/lib/users';
import { formatLastSeen } from '@/lib/lastSeen';
import { BLOCK_CONFIRM_TEXT } from '@/constants';
import { BlockIcon } from './BlockIcon';
import { StarIcon } from './StarIcon';

// top of the open chat: who you're talking to, the favorite star and Block
export function ChatHeader({
  user,
  typing,
  online,
  lastSeenAt,
  favorite,
  onToggleFavorite,
  blocked,
  onToggleBlock,
}: ChatHeaderProps) {
  // blocking asks first; unblocking doesn't (easy to undo)
  function handleBlock() {
    if (blocked || window.confirm(BLOCK_CONFIRM_TEXT)) onToggleBlock();
  }

  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{nameOf(user)}</span>
        <span className="text-xs text-zinc-500">
          {/* typing… beats online, online beats last seen, then @username */}
          {typing
            ? 'typing…'
            : online
              ? 'online'
              : lastSeenAt
                ? formatLastSeen(lastSeenAt)
                : `@${user.username}`}
        </span>
      </span>
      <span className="flex items-center">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
          title={favorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`rounded-full p-2 hover:bg-zinc-100 ${
            favorite ? 'text-amber-500' : 'text-zinc-400'
          }`}
        >
          <StarIcon filled={favorite} />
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
    </header>
  );
}
