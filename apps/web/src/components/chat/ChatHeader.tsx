import type { ChatHeaderProps } from './types';
import { nameOf } from '@/lib/users';
import { StarIcon } from './StarIcon';

// top of the open chat: who you're talking to, and the favorite star
export function ChatHeader({
  user,
  typing,
  online,
  favorite,
  onToggleFavorite,
}: ChatHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{nameOf(user)}</span>
        <span className="text-xs text-zinc-500">
          {/* typing… beats online, online beats @username */}
          {typing ? 'typing…' : online ? 'online' : `@${user.username}`}
        </span>
      </span>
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
    </header>
  );
}
