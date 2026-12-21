import type { ChatHeaderProps } from './types';
import { Avatar } from '../common/Avatar';
import { SearchIcon } from '../icons/SearchIcon';

// top of the open chat: its photo, name (a person, or a group's title) and
// a status line under it, and 🔍 on the right. The name opens the group's
// info, or the person's contact info
export function ChatHeader({
  title,
  avatar,
  status,
  onToggleInfo,
  searchOpen,
  onToggleSearch,
  onBack,
}: ChatHeaderProps) {
  // the photo, the name and the status line under it
  const who = (
    <>
      <Avatar name={title} size="sm" {...avatar} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="truncate text-xs text-muted">{status}</span>
      </span>
    </>
  );

  return (
    <header className="flex items-center justify-between gap-1 border-b border-line bg-surface px-3 py-3 md:px-6">
      {/* phones (one panel at a time): back to the chat list */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="-ml-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-fill md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      {onToggleInfo ? (
        // the photo and name open the group's / the person's info
        <button
          type="button"
          onClick={onToggleInfo}
          title={avatar.group ? 'Group info' : 'Contact info'}
          className="-my-1 -ml-2 flex min-w-0 cursor-pointer items-center gap-3 rounded-lg py-1 pr-3 pl-2 text-left hover:bg-fill"
        >
          {who}
        </button>
      ) : (
        <span className="flex min-w-0 items-center gap-3">{who}</span>
      )}
      <span className="ml-auto flex items-center">
        {/* any saved chat: search in its messages */}
        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            aria-pressed={searchOpen}
            aria-label="Search in chat"
            title="Search in chat"
            className={`rounded-full p-2 hover:bg-fill ${
              searchOpen ? 'bg-fill text-fg' : 'text-faint'
            }`}
          >
            <SearchIcon />
          </button>
        )}
      </span>
    </header>
  );
}
