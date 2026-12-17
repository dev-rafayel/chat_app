import type { ChatSearchProps } from './types';
import { GroupIcon } from './GroupIcon';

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
// @username (nothing is sent to the server), the "New chat" button, the
// only way to find new people (by phone number), and "New group".
export function ChatSearch({
  query,
  onQueryChange,
  onNewChat,
  onNewGroup,
}: ChatSearchProps) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Search chats…"
        aria-label="Search chats"
        className="min-w-0 flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
      />
      <button
        type="button"
        onClick={onNewChat}
        aria-label="New chat"
        title="New chat"
        className="shrink-0 cursor-pointer rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      >
        <NewContactIcon />
      </button>
      <button
        type="button"
        onClick={onNewGroup}
        aria-label="New group"
        title="New group"
        className="shrink-0 cursor-pointer rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      >
        <GroupIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
