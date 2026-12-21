import type { ChatSearchProps } from './types';
import { SearchIcon } from '../icons/LineIcons';

// A person with a + next to them: "new chat"
function NewContactIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

// The row above the chat list: a box that filters your own chats by name or
// @username (nothing is sent to the server), and the "New chat" button: find
// new people (by phone number), or start a new group.
export function ChatSearch({
  query,
  onQueryChange,
  onNewChat,
}: ChatSearchProps) {
  return (
    <div className="flex items-center gap-2">
      {/* the whole box is the field: a click on the magnifier focuses it */}
      <label className="flex min-w-0 flex-1 cursor-text items-center gap-2.5 rounded-xl bg-subtle px-3 ring-1 ring-line-strong">
        <SearchIcon className="size-5 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search"
          aria-label="Search chats"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      <button
        type="button"
        onClick={onNewChat}
        aria-label="New chat"
        title="New chat"
        className="shrink-0 cursor-pointer rounded-md p-2 text-secondary hover:bg-fill hover:text-fg"
      >
        <NewContactIcon />
      </button>
    </div>
  );
}
