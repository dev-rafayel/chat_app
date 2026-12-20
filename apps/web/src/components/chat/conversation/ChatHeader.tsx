import type { ChatHeaderProps } from './types';
import { BLOCK_CONFIRM_TEXT } from './constants';
import { Avatar } from '../common/Avatar';
import { BellIcon } from '../icons/BellIcon';
import { BlockIcon } from '../icons/BlockIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { StarIcon } from '../icons/StarIcon';
import { TrashIcon } from '../icons/TrashIcon';

// top of the open chat: its name (a person, or a group's title), a status
// line under it; direct chats: the favorite star, Block and Delete chat;
// groups: ⓘ
export function ChatHeader({
  title,
  avatar,
  status,
  favorite,
  onToggleFavorite,
  blocked,
  onToggleBlock,
  infoOpen,
  onToggleInfo,
  muted,
  onToggleMute,
  searchOpen,
  onToggleSearch,
  onDeleteChat,
}: ChatHeaderProps) {
  // blocking asks first; unblocking doesn't (easy to undo)
  function handleBlock() {
    if (blocked || window.confirm(BLOCK_CONFIRM_TEXT)) onToggleBlock?.();
  }

  // the photo, the name and the status line under it
  const who = (
    <>
      <Avatar name={title} size="sm" {...avatar} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="truncate text-xs text-zinc-500">{status}</span>
      </span>
    </>
  );

  return (
    <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-3">
      {onToggleInfo ? (
        // groups: the photo and name open the group's info, like ⓘ
        <button
          type="button"
          onClick={onToggleInfo}
          title="Group info"
          className="-my-1 -ml-2 flex min-w-0 cursor-pointer items-center gap-3 rounded-lg py-1 pr-3 pl-2 text-left hover:bg-zinc-100"
        >
          {who}
        </button>
      ) : (
        <span className="flex min-w-0 items-center gap-3">{who}</span>
      )}
      <span className="flex items-center">
        {/* any saved chat: search in its messages */}
        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            aria-pressed={searchOpen}
            aria-label="Search in chat"
            title="Search in chat"
            className={`rounded-full p-2 hover:bg-zinc-100 ${
              searchOpen ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-400'
            }`}
          >
            <SearchIcon />
          </button>
        )}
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
        {/* a saved direct chat: delete it for me (it asks first) */}
        {onDeleteChat && (
          <button
            type="button"
            onClick={onDeleteChat}
            aria-label="Delete chat"
            title="Delete chat"
            className="rounded-full p-2 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"
          >
            <TrashIcon />
          </button>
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
